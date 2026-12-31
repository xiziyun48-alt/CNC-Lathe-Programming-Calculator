#!/usr/bin/env python3
"""
Zero-Gradle-download Android APK builder for 车工计算离线版.
Works on both Windows and Linux (including GitHub Actions) using JDK + Android SDK
(aapt2, javac, d8, zipalign, apksigner).
"""

import os
import platform
import shutil
import struct
import subprocess
import sys
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ANDROID_DIR = ROOT / "android"
ASSETS_DIR = ROOT / "assets"
BUILD_DIR = ROOT / "build"
DIST_DIR = ROOT / "dist"

IS_WIN = platform.system() == "Windows"


def find_jdk() -> Path:
    env = os.environ.get("JAVA_HOME")
    if env and Path(env).exists():
        return Path(env)
    javac_bin = shutil.which("javac")
    if javac_bin:
        return Path(javac_bin).resolve().parent.parent
    raise FileNotFoundError("JAVA_HOME not set and javac not found on PATH.")


def find_sdk() -> Path:
    for var in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        env = os.environ.get(var)
        if env and Path(env).exists():
            return Path(env)
    raise FileNotFoundError("ANDROID_HOME / ANDROID_SDK_ROOT not set.")


def find_build_tools(sdk_home: Path) -> Path:
    bt_root = sdk_home / "build-tools"
    if not bt_root.exists():
        raise FileNotFoundError(f"Android build-tools directory missing: {bt_root}")
    versions = sorted([p for p in bt_root.iterdir() if p.is_dir()], key=lambda p: [int(x) if x.isdigit() else x for x in p.name.split(".")])
    if not versions:
        raise FileNotFoundError(f"No build-tools versions installed under {bt_root}")
    return versions[-1]


def find_android_jar(sdk_home: Path) -> Path:
    preferred = sdk_home / "platforms" / "android-30" / "android.jar"
    if preferred.exists():
        return preferred
    plat_root = sdk_home / "platforms"
    jars = sorted(plat_root.glob("android-*/android.jar")) if plat_root.exists() else []
    if not jars:
        raise FileNotFoundError(f"No android.jar found under {plat_root}")
    return jars[-1]


def tool_path(base_dir: Path, name: str, win_ext: str = ".exe") -> Path:
    if IS_WIN:
        p = base_dir / (name + win_ext)
        if p.exists():
            return p
    return base_dir / name


def run(cmd, **kwargs):
    print(">", " ".join(str(c) for c in cmd))
    res = subprocess.run([str(c) for c in cmd], **kwargs)
    if res.returncode != 0:
        sys.exit(res.returncode)


def make_fallback_png(path: Path, size: int = 96):
    """Generate a crisp 96x96 RGBA PNG launcher icon for Android < 8 fallback."""
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            dx, dy = x - size / 2, y - size / 2
            r = (dx * dx + dy * dy) ** 0.5
            if r > size * 0.47:
                rgba = (15, 23, 42, 0)
            else:
                rgba = (15, 23, 42, 255)
                nx, ny = x / size, y / size
                in_shaft = (
                    (0.20 <= nx <= 0.42 and 0.34 <= ny <= 0.66)
                    or (0.42 < nx <= 0.64 and 0.40 <= ny <= 0.60)
                    or (0.64 < nx <= 0.80 and abs(ny - 0.50) <= 0.10 - (nx - 0.64) * 0.38)
                )
                if in_shaft:
                    rgba = (56, 189, 248, 255)
                if 0.16 <= nx <= 0.84 and abs(ny - 0.50) <= 0.018:
                    rgba = (251, 191, 36, 255)
                if 0.60 <= ny <= 0.78 and abs(nx - 0.68) <= (ny - 0.58) * 0.55:
                    rgba = (251, 191, 36, 255)
            row.extend(rgba)
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def ensure_keystore(keytool: Path, ks_path: Path, ks_pass: str, alias: str):
    if ks_path.exists():
        return
    ks_path.parent.mkdir(parents=True, exist_ok=True)
    run([
        keytool, "-genkeypair", "-v",
        "-keystore", ks_path,
        "-storepass", ks_pass,
        "-keypass", ks_pass,
        "-alias", alias,
        "-keyalg", "RSA", "-keysize", "2048",
        "-validity", "10000",
        "-dname", "CN=ChegongCalc, OU=Lathe, O=OfflineTools, L=CN, ST=CN, C=CN",
    ])


def main():
    jdk_home = find_jdk()
    sdk_home = find_sdk()
    build_tools = find_build_tools(sdk_home)
    android_jar = find_android_jar(sdk_home)

    aapt2 = tool_path(build_tools, "aapt2", ".exe")
    d8 = tool_path(build_tools, "d8", ".bat")
    zipalign = tool_path(build_tools, "zipalign", ".exe")
    apksigner = tool_path(build_tools, "apksigner", ".bat")
    javac = tool_path(jdk_home / "bin", "javac", ".exe")
    keytool = tool_path(jdk_home / "bin", "keytool", ".exe")

    for p in (android_jar, aapt2, d8, zipalign, apksigner, javac):
        if not p.exists():
            raise FileNotFoundError(f"Required SDK/JDK tool missing: {p}")

    if BUILD_DIR.exists():
        shutil.rmtree(BUILD_DIR)
    (BUILD_DIR / "res_compiled").mkdir(parents=True)
    (BUILD_DIR / "gen").mkdir(parents=True)
    (BUILD_DIR / "classes").mkdir(parents=True)
    (BUILD_DIR / "dex").mkdir(parents=True)
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Generate fallback PNG icon
    make_fallback_png(ANDROID_DIR / "res" / "mipmap-xhdpi" / "ic_launcher.png", 96)

    # 2. Compile resources with aapt2
    res_zip = BUILD_DIR / "res_compiled" / "res.zip"
    run([aapt2, "compile", "--dir", ANDROID_DIR / "res", "-o", res_zip])

    # 3. Link resources + AndroidManifest + assets into base APK and generate R.java
    base_apk = BUILD_DIR / "base.apk"
    run([
        aapt2, "link",
        "-I", android_jar,
        "--manifest", ANDROID_DIR / "AndroidManifest.xml",
        "-A", ASSETS_DIR,
        "--java", BUILD_DIR / "gen",
        "--min-sdk-version", "23",
        "--target-sdk-version", "30",
        "-o", base_apk,
        res_zip,
    ])

    # 4. Compile Java sources (targeting Java 8 bytecode for Android API 23+)
    java_files = list((ANDROID_DIR / "java").rglob("*.java")) + list((BUILD_DIR / "gen").rglob("*.java"))
    run([
        javac, "--release", "8",
        "-cp", android_jar,
        "-d", BUILD_DIR / "classes",
        *java_files,
    ])

    # 5. Convert .class files to classes.dex with d8
    class_files = list((BUILD_DIR / "classes").rglob("*.class"))
    run([
        d8, "--min-api", "23",
        "--lib", android_jar,
        "--output", BUILD_DIR / "dex",
        *class_files,
    ])

    # 6. Inject classes.dex into APK zip
    unsigned_apk = BUILD_DIR / "unsigned.apk"
    shutil.copy2(base_apk, unsigned_apk)
    with zipfile.ZipFile(unsigned_apk, "a", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(BUILD_DIR / "dex" / "classes.dex", "classes.dex")

    # 7. Zipalign
    aligned_apk = BUILD_DIR / "aligned.apk"
    run([zipalign, "-f", "4", unsigned_apk, aligned_apk])

    # 8. Sign APK (v1 + v2 + v3)
    ks_path = Path(os.environ.get("APK_KEYSTORE", str(ROOT / "signing" / "debug.keystore")))
    ks_pass = os.environ.get("APK_KEYSTORE_PASS", "android")
    ks_alias = os.environ.get("APK_KEY_ALIAS", "androiddebugkey")
    ensure_keystore(keytool, ks_path, ks_pass, ks_alias)
    out_apk = DIST_DIR / "chegong-calc-offline-v5.0.0.apk"
    run([
        apksigner, "sign",
        "--ks", ks_path,
        "--ks-pass", f"pass:{ks_pass}",
        "--key-pass", f"pass:{ks_pass}",
        "--ks-key-alias", ks_alias,
        "--out", out_apk,
        aligned_apk,
    ])

    # 9. Verify signature
    run([apksigner, "verify", "--verbose", out_apk])
    print(f"\nBUILD SUCCESS! Signed APK: {out_apk} ({out_apk.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
