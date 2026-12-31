/**
 * Offline GSK980TDc Reference Data (derived from 2014 4th Ed. User Manual & Skill)
 */
(function (root) {
  'use strict';

  var G_CODES = [
    { code: 'G00', grp: '01*', name: '快速定位', note: '各轴独立快移，路径非直线，退刀注意先后顺序' },
    { code: 'G01', grp: '01', name: '直线插补', note: '支持广数倒角 L、圆角 D 及图纸角度 Q 直接输入' },
    { code: 'G02', grp: '01', name: '顺时针圆弧(后刀座)', note: '前刀座为逆时针；R>0 ≤180°，R<0 >180°；整圆用 I/K' },
    { code: 'G03', grp: '01', name: '逆时针圆弧(后刀座)', note: '前刀座为顺时针；I/K 与 R 共段时 R 有效' },
    { code: 'G04', grp: '00', name: '暂停 / 准停', note: 'P 为毫秒(整数)，X/U 为秒；不填为准停' },
    { code: 'G05', grp: '01', name: '三点圆弧插补', note: 'I/K 为圆弧中间点相对起点的增量(I 为半径)' },
    { code: 'G6.2 / G6.3', grp: '01', name: '椭圆插补', note: 'A 长半轴，B 短半轴，Q 夹角(单位 0.001°，如 60°=Q60000)' },
    { code: 'G7.2 / G7.3', grp: '01', name: '抛物线插补', note: 'P 为最小输入增量(IS-B×1000 / IS-C×10000)，Q 为 0.001°' },
    { code: 'G7.1', grp: '00', name: '圆柱插补', note: 'G7.1 C半径 启动，G7.1 C0 取消；仅限 G98，无 G00' },
    { code: 'G12.1 / G13.1', grp: '21', name: '极坐标插补', note: '须独立成段；仅限 G98 且先取消 C 刀补' },
    { code: 'G17 / G18* / G19', grp: '16', name: '平面选择', note: '默认 G18(ZX)；G70~G76/G90/G92/G94 仅限 G18' },
    { code: 'G20 / G21*', grp: '06', name: '英制 / 公制输入', note: '对应状态参数 No.001#0' },
    { code: 'G28 / G30', grp: '00', name: '回机床参考点', note: '经中间点回第 1 / 第 2~4 参考点，会取消该轴刀偏' },
    { code: 'G32 / G34', grp: '01', name: '等距 / 变距螺纹', note: '须先切 G97、取消 G40；Q 起始角单位 0.001°' },
    { code: 'G33 / G84 / G88', grp: '01', name: '柔性 / 刚性攻丝', note: 'G84/G88 前须指令 M29 S_，用 G80 取消' },
    { code: 'G40* / G41 / G42', grp: '07', name: '刀尖半径补偿', note: '起刀/取消只能用 G00/G01；前后刀座左右方向相反' },
    { code: 'G50 / G52 / G54~59', grp: '00/14', name: '坐标系与限速', note: 'G50 S_ 限制 G96 最高转速；G52 局部坐标系' },
    { code: 'G65 / G66 / G67', grp: '00/12', name: '宏调用/模态宏', note: '支持 4 级嵌套；G65 Hm 算术跳转或 G65 P_ 传参' },
    { code: 'G70', grp: '00', name: '精加工循环', note: 'G70 P(ns) Q(nf)，须写在精车程序段之后' },
    { code: 'G71', grp: '00', name: '轴向粗车循环', note: 'Ⅰ型 ns 仅 X；Ⅱ型 ns 含 X 与 W0（≤10 凹槽，W 留 0）；广数支持 K0/1、J0/1' },
    { code: 'G72', grp: '00', name: '径向粗车循环', note: '端面分层粗车；Ⅰ型 ns 仅 Z；Ⅱ型 ns 含 Z 与 U0' },
    { code: 'G73', grp: '00', name: '封闭切削循环', note: '铸锻成型毛坯；U(Δi) 为半径值，R(d) 为粗车次数' },
    { code: 'G74 / G75', grp: '00', name: '端面 / 径向切槽', note: 'P/Q 为最小输入增量整数(无小数点)；盲孔/单槽省略 R(Δd)' },
    { code: 'G76', grp: '00', name: '多重螺纹循环', note: 'P(m)(r)(a) 6位；Q(Δdmin)/P(k)/Q(Δd) 均为最小输入增量整数(半径)' },
    { code: 'G78', grp: '00', name: '增强型螺纹循环(广数)', note: 'P(m切深0等/1递减)(r0中/1左/2右/3交替)(a角度) D精车 L头数 E旋进' },
    { code: 'G90 / G94', grp: '01', name: '轴向 / 径向固定循环', note: 'R 为半径锥度差值，|R|≤|U/2| (G90) 或 |R|≤|W| (G94)' },
    { code: 'G92', grp: '01', name: '螺纹切削循环', note: '直/锥螺纹，J/K 退尾，L 多头(1~99)，F 为导程' },
    { code: 'G96 / G97*', grp: '02', name: '恒线速 / 恒转速', note: '用 G96 前务必先 G50 S_ 限速；车螺纹务必切回 G97' },
    { code: 'G98* / G99', grp: '03', name: '每分 / 每转进给', note: 'Fm = Fr × S；G99 需主轴编码器' }
  ];

  var M_CODES = [
    { code: 'M00 / M01', name: '程序暂停 / 选择停', note: '单段内仅允许 1 个 M 代码' },
    { code: 'M02 / M30', name: '程序结束 / 结束并复位', note: 'M30 自动取消刀补、停主轴/冷却液、件数+1' },
    { code: 'M03 / M04 / M05*', name: '主轴正转 / 反转 / 停止', note: 'M03/M04 与 G 代码同时执行，M05 在运动后执行' },
    { code: 'M08 / M09*', name: '冷却液开 / 关', note: '标准 PLC 互锁保持' },
    { code: 'M10 / M11', name: '尾座进 / 退', note: '主轴旋转时不允许退尾座' },
    { code: 'M12 / M13', name: '卡盘夹紧 / 松开', note: '主轴旋转时禁止松开卡盘' },
    { code: 'M14 / M15*', name: '主轴位置(Cs) / 速度模式', note: '刚性螺纹 G32.1 前切 M14 + G50 C0' },
    { code: 'M29', name: '刚性攻丝前导代码', note: '紧接在 G84/G88 之前，中间不得有轴移动' },
    { code: 'M41~M44', name: '主轴自动换 1~4 档', note: '各档最高转速见参数 No.037~040' },
    { code: 'M98 / M99', name: '子程序调用 / 返回', note: 'M98 P次数+4位子程序号，最多 4 级嵌套；主程序 M99 死循环' }
  ];

  var ALARMS = [
    { code: '003', title: '单字字符数超限', fix: '单字必须为 2~11 字符，去掉多余小数位' },
    { code: '010', title: '同段重复指令地址', fix: '单段只能有 1 个 M/S/T，其他非可重复地址不可重复' },
    { code: '014', title: '01 组与 00/12 组共段', fix: 'G00/G01 等不要与 G04/G28/G50/G65/G70~G78 写在同一行' },
    { code: '016 / 017', title: '刀号或刀补号超范围', fix: '广数 T 代码必须 4 位补零如 T0101（刀位 01~32，刀补 00~32）' },
    { code: '020 / 131', title: 'C 刀补状态下执行禁令', fix: '换刀、切换平面、车螺纹(G32等)、攻丝前先用 G40 取消刀补' },
    { code: '031 / 034', title: 'G71/G72 非单调或超 100 段', fix: '凹槽轮廓须用Ⅱ型（ns 段写 W0/U0），轮廓段 ≤100 段' },
    { code: '048 / 053 / 054', title: 'G76 牙高或首刀切深错误', fix: '检查 IS-B(×1000) / IS-C(×10000) 缩放，且 P(k) ≥ R(d)' },
    { code: '258 / 259 / 263', title: 'C 刀补圆弧起刀或缓冲溢出', fix: '建立/取消刀补只用 G00/G01；刀补内连续非移动段不得 ≥7 段' },
    { code: '281~289', title: '倒角 L / 圆角 D 几何错误', fix: '广数用 L 倒角、D 圆角（非 FANUC ,C/,R），且不能大于邻边长度' },
    { code: '406', title: '螺纹进给超上限 No.027', fix: '降低主轴转速 S，使 转速×导程 ≤ 切削上限速度' }
  ];

  var TOOL_NOSE_DIR = [
    { t: 'T3', dx: '-R', dz: '-R', desc: '常用外圆右偏车刀（向 -Z 切削）' },
    { t: 'T2', dx: '+R', dz: '-R', desc: '常用内孔镗刀（向 -Z 切削）' },
    { t: 'T4', dx: '-R', dz: '+R', desc: '外圆左偏车刀（向 +Z 切削）' },
    { t: 'T1', dx: '+R', dz: '+R', desc: '内孔反镗刀（向 +Z 切削）' },
    { t: 'T8', dx: '-R', dz: '0', desc: '外圆切槽刀 / 中性圆鼻刀' },
    { t: 'T6', dx: '+R', dz: '0', desc: '内孔切槽刀' },
    { t: 'T7', dx: '0', dz: '-R', desc: '端面切槽刀' },
    { t: 'T5', dx: '0', dz: '+R', desc: '反端面切槽刀' },
    { t: 'T0 / T9', dx: '0', dz: '0', desc: '以刀尖圆弧中心对刀编程' }
  ];

  var KND_DIFF = [
    { item: '增强螺纹循环', gsk: 'G78 P13xx Q R D L（交替侧刃+多头）', knd: '无 G78（报 PS1205）！改用 G76 P_ Q_ R_ E01 + 第二行 L 多头（E01=等面积错齿）' },
    { item: 'G76 报警防线', gsk: '要求 P(k) ≥ R(d)', knd: '严格要求 k > d + Δd（手册P165），否则报 PS0514 报警！本软件已自动限幅' },
    { item: 'G92 退尾与封闭槽', gsk: 'J/K 退尾毫米值；封闭槽写 J0', knd: 'J/K 是退尾加速度比例(0.01~4.0)，写 J0 必报警！退尾宽度用 P(0~99，单位0.1L)，封闭槽写 P0' },
    { item: 'G74 端面槽 P 步距', gsk: 'P(Δi) 为直径值（最小增量整数）', knd: 'P(Δi) 为半径值（手册P157，与 FANUC/G75 一致），切不可照搬广数2倍值' },
    { item: 'G32 起始角 Q 单位', gsk: '单位 0.001°（180° = Q180000）', knd: '单位 度(0~360)（180° = Q180.0，超 360 按 0° 处理，手册P37/P40）' },
    { item: '宏程序函数与除法', gsk: '支持 ABS[浮点]、整数除法得浮点、支持 A 类宏 G65 Hxx', knd: '浮点数必须用 FABS[...]（ABS 遇浮点报错P248）；整数/整数会截断取整须写 2.0/360.0；不支持 G65 Hxx' },
    { item: '椭圆 / 抛物线', gsk: '原生 G6.2/G6.3、G7.2/G7.3', knd: '无 G6.2/6.3/7.3（G07.2 是数字主轴螺纹插补！），必须使用 B 类宏插补' },
    { item: '前刀座 G41/G42', gsk: '前刀座需将 G41 与 G42 互换', knd: '手册P181规定：无论前后刀座，G41/G42 一律按后刀架方式编程（仅 G02/G03 按刀座）' },
    { item: '钻深孔循环', gsk: 'G74 啄钻或 B 类宏', knd: '额外原生支持 G83 Z_ R_ Q(mm带小数) F_ ; G80 ; 与高速啄钻 G83.5' },
    { item: '小数点 / 刀偏取消 / 上限', gsk: 'Txx00 U0 W0；G71Ⅱ型支持 J1；进给上限 15000', knd: '坐标/R/F 带小数点防 POD=1 报 PS1202；取消刀偏用 Txx00；G71Ⅱ型不写 J1；进给上限 48000' }
  ];

  var KND_ALARMS = [
    { code: 'PS0514', title: 'G76 牙高/精车余量/首刀深冲突', fix: '手册P165：必须满足 牙高k > 精车余量d + 首刀切深Δd（均为半径值）' },
    { code: 'PS1202', title: '小数点格式错误 (POD/PQDOT)', fix: '坐标/R/F 须带小数点(如 0.0)；G74/G75/G76 的 P/Q 默认不得带小数点' },
    { code: 'PS1205', title: '非法 G 代码', fix: 'A类G代码下禁止使用 G78、G6.2/6.3、G7.3 等非凯恩帝代码' },
    { code: '宏运行报警', title: 'ABS 浮点异常或整数截断为 0', fix: '浮点绝对值改用 FABS[#1]；除法分母加小数点如 /2.0、/360.0' }
  ];

  var api = {
    G_CODES: G_CODES,
    M_CODES: M_CODES,
    ALARMS: ALARMS,
    TOOL_NOSE_DIR: TOOL_NOSE_DIR,
    KND_DIFF: KND_DIFF,
    KND_ALARMS: KND_ALARMS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GSKRef = api;
})(typeof window !== 'undefined' ? window : globalThis);
