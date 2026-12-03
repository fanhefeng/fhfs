/** Scene descriptions also name the artwork when the renderer selects a still. */
export interface FrameCopy {
  title: string;
  image: string;
  zh: string;
  en: string;
}
function scene(title: string, image: string, zh: string, en: string): FrameCopy {
  return { title, image, zh, en };
}
export const sceneCopy: Record<string, FrameCopy> = {
  "001": scene(
    "布球折叠",
    "蓝色织物拼成球面，菱形布片的边缘卷入接缝。",
    "拖动或用方向键转动布球，轻点布面或按 Enter 传出褶皱。",
    "Drag or use the arrow keys to turn the cloth. Tap or press Enter to send a ripple.",
  ),
  "002": scene(
    "玻璃之泪",
    "棚灯下的一滴鲁珀特之泪，圆头连着一条细长的玻璃尾。",
    "轻点细尾折断玻璃；滚动、拖动或用方向键查看断裂的瞬间。Enter 可折断或复原。",
    "Tap the thin tail to snap it. Scroll, drag or use the arrow keys to scrub the fracture. Enter breaks or reforms the drop.",
  ),
  "003": scene(
    "冰与柠檬",
    "六格铅笔与水彩画记录包着柠檬片的冰块化为一汪水。",
    "点选任一画格，从铅笔线稿开始重看这一段融冰过程。",
    "Tap a panel to replay that stage of the melt, starting with its pencil sketch.",
  ),
  "004": scene(
    "线绳缠结",
    "七根不同墨色的线穿过纸面，在交叉处彼此遮挡。",
    "绕圈搅动线绳，缓慢直划梳开缠结；也可以抓住线头。S 搅动，C 梳开。",
    "Stir in circles to tangle the strands or draw a slow straight stroke to comb them. You can also pull an end. S stirs, C combs.",
  ),
  "005": scene(
    "苔石",
    "粗糙的岩面上，绿色苔丛沿着石缝向外生长。",
    "轻点石面播种，拖动或用方向键翻转石头。Enter 可随机种下一处苔藓。",
    "Tap the stone to seed moss. Drag or use the arrow keys to turn the stone. Enter seeds a random patch.",
  ),
  "006": scene(
    "机械天体仪",
    "黄铜天体仪上有六颗行星，齿轮与支臂围绕太阳交错排列。",
    "抓住任意一颗行星绕太阳拖动，观察整组齿轮如何传动。也可用方向键转动。",
    "Drag any planet along its orbit to drive the gear train. The arrow keys also turn the instrument.",
  ),
  "007": scene(
    "木中洞穴",
    "年轮围着幽暗的树洞，深处依次露出树根、泥土、岩层和晶洞。",
    "滚动、拖动或用方向键沿树洞深入，再反向返回。",
    "Scroll, drag or use the arrow keys to travel down the hollow and back again.",
  ),
  "008": scene(
    "超立方体",
    "八个立方体折成四维超立方体，也可查看十六个顶点的投影。",
    "在展开图上横拖调整折叠，纵拖改变倾角。切到投影图，用拖动或方向键旋转。",
    "Drag across the net to fold it and vertically to tilt. Switch to the projection and drag or use the arrow keys to rotate.",
  ),
  "009": scene(
    "干涉薄膜",
    "金属立方体撑起彩色薄膜；膜被拉伸时会显示不同的干涉色。",
    "拖动金属方块拉伸薄膜，按住膜面压出凹痕，拖动空白处旋转。Enter 随机拉动一块。",
    "Drag a metal cube to stretch the film, press the skin to dent it, or drag the background to turn. Enter pulls a random cube.",
  ),
  "010": scene(
    "折射焦散",
    "窗边白色基座上的透明雕塑把光线折射到墙和地面上。",
    "拖动雕塑或按 Enter 让它晃动。在材质面板中调整颜色、形状和光线。",
    "Drag the sculpture or press Enter to set it wobbling. Open Material to adjust its shape, colour and light.",
  ),
  "011": scene(
    "钢的锈蚀",
    "焊接钢块的六角螺栓被潮湿空气和盐分逐渐锈蚀。",
    "拖动钢块查看各面，轻点敲落锈片。拖动时间轴或按 Enter 推进年份。",
    "Drag to turn the steel and tap to dislodge rust. Scrub the timeline or press Enter to advance the years.",
  ),
  "012": scene(
    "落羽",
    "一根带褐色横纹的羽毛在纸面前摇摆飘落。",
    "在羽毛附近移动指针或划动，让它随气流偏转。也可用「送风」按钮。",
    "Move the pointer or swipe near the feather, or activate Blow to send it a gust.",
  ),
  "013": scene(
    "砂庭迷宫",
    "一条小径在砂面上绕过七圈，入口处放着一把耙子。",
    "沿着小径按住并拖动耙子。方向键可移动，Enter 可自动往返中心。",
    "Press and drag along the path to rake it. Use the arrow keys to move or Enter to walk to the centre and back.",
  ),
  "014": scene(
    "弦的张力",
    "胡桃木琴框上固定着七根弦，每根弦都连着一枚黄铜弦钮。",
    "点拨或横扫琴弦，上下拖动弦钮调音。数字 1–7 拨弦，左右键选弦，上下键调音。",
    "Pluck or sweep the strings and drag a tuning peg vertically. Keys 1–7 pluck, left and right select, up and down tune.",
  ),
  "015": scene(
    "热浪蜃景",
    "版画中的公路通往橙色太阳，水面似的倒影在热浪中摇曳。",
    "滚动、向上拖动或按向上键沿公路前进，观察远处的倒影。",
    "Scroll, drag upward or press the up arrow to drive towards the mirage.",
  ),
  "016": scene(
    "马勃与孢子",
    "三枚马勃菌从鼓起的菌体喷出成团的孢子。",
    "轻压任一马勃喷出孢子，等它恢复后可再试。按 Enter 压下最大的马勃。",
    "Press a puffball to release spores and let it refill. Enter presses the largest one.",
  ),
  "017": scene(
    "水下海带",
    "阳光穿过海水，叶片和金色气囊挂在一根弯曲的海带柄上。",
    "在水中划过或使用方向键产生水流，观察海带如何弯曲。",
    "Move through the water or use the arrow keys to send a current through the frond.",
  ),
  "018": scene(
    "水晶摆",
    "银链悬挂的切面水晶把彩色光斑映在墙上。",
    "提起水晶后松开，或轻点让它旋转。方向键推动，Enter 释放，空格旋转。",
    "Lift the crystal and release it, or tap to spin. The arrow keys push, Enter drops and Space spins.",
  ),
  "019": scene(
    "陨石烧蚀",
    "漫画网点绘出的黄昏里，一颗流星带着分叉的火尾掠过山镇。",
    "轻点画面或按 Enter 发出另一颗流星。",
    "Tap the sky or press Enter to send another meteor.",
  ),
  "020": scene(
    "蚕茧",
    "六枚白色蚕茧悬在细丝之间，逆光透过茧壳。",
    "左右拖动查看蚕茧的前后层次，用滑杆把光源从正面移到背面。",
    "Drag sideways to rotate the cocoons. Move the slider to take the light from front to back.",
  ),
  "021": scene(
    "莴苣抽薹",
    "莴苣由莲座抽茎、开花，成熟的绒毛种子随风散开。",
    "滚动、拖动或用方向键推进季节。种子成熟时轻点或按 Enter 摇落它们。",
    "Scroll, drag or use the arrow keys to advance the season. Tap or press Enter to shake loose the ripe seeds.",
  ),
  "022": scene(
    "回声定位",
    "声波扫过黑暗洞穴时，石壁、钟乳石和水面亮起青色光点。",
    "轻点或按 Enter 发出声波。滚动或滑动加速，移动指针或拖动转向。",
    "Tap or press Enter to send a pulse. Scroll or swipe to accelerate and move or drag to steer.",
  ),
  "023": scene(
    "熔岩",
    "漆黑的熔岩壳缓慢移动，板块间透出橙黄岩浆和气泡。",
    "移动指针加热下方岩壳，拖动或用方向键转动熔岩球。",
    "Move the pointer to heat the crust beneath it. Drag or use the arrow keys to turn the lava.",
  ),
  "024": scene(
    "草编悬巢",
    "黄胸织布鸟的倒垂草巢由草环逐渐编成巢腹和低垂的入口。",
    "滚动或用上下键编织与拆开草巢，横向拖动观察背面。",
    "Scroll or use the up and down keys to weave and unweave, and drag sideways to turn the nest.",
  ),
  "025": scene(
    "半透明丝巾",
    "逆光下的一长幅浅色丝雪纺在深色背景中飘动，交叠处更亮。",
    "让指针在丝巾上划过，用气流托起薄纱。",
    "Move the pointer or drag through the veil to lift it on a current of air.",
  ),
  "028": scene(
    "蜂蜡巢房",
    "逆光照亮六边形蜂蜡壁，部分巢房盛着蜂蜜或封上浅色蜡盖。",
    "移动指针调整背光，拖动倾斜蜂巢，滚动或用方向键让下缘长出新巢房。",
    "Move the pointer to shift the backlight, drag to tilt, or scroll or use the arrow keys to grow the comb.",
  ),
};
