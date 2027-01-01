// UniComp V0.2 数据层
// 核验状态统一枚举（v0.2）：official_verified / pending / outdated / unverified
// 原则不变：仅收录可公开查证的真实赛事；
//   - officialUrl 来自中国高等教育学会竞赛目录页所载链接（S1），站点可达性已抽检；
//   - participation（参赛对象）/ conditions（参赛条件）仅录入历届公开章程中稳定、广泛一致的条款，
//     未录入的显示"待核实"，一律以主办方当年官方通知为准，不编造。
// 来源 S1：https://www.cahe.edu.cn/site/content/17082.html（目录详情）
//   及高校教务处对目录的完整转载页：https://www.sdaeu.edu.cn/jwc/info/1047/2528.htm（含 84 项官网链接）

import { basicCompetitions } from "./competitions-basic";

export type VerifyStatus =
  | "official_verified"
  | "pending"
  | "outdated"
  | "unverified";

// 分层：deep = 深度精核档案（章程级结构化条款）；basic = 目录在册基础卡片（六要素+待核徽标）
export type Tier = "deep" | "basic";

export interface Condition {
  kind: "teamSize" | "enrollment" | "majorLimit" | "gradeLimit";
  label: string;
  value: string;
  source: string;
}

export interface Competition {
  slug: string;
  name: string;
  category: string; // 学科领域（主分类）
  interestTags: string[]; // 兴趣方向标签（可与主分类不同）
  suitableMajors: string[];
  crossDiscipline: boolean;
  organizer: string | null; // 主办方；null = 待核实
  level: string;
  intro: string;
  participation: { text: string; source: string } | null; // 参赛对象
  conditions: Condition[]; // 参赛条件（结构化）
  editionNote: string | null; // 最近届次备注（仅目录/官方通知明确记载才填）
  officialUrl: string | null; // 官网（目录所载链接）
  officialUrlNote?: string; // 链接核验备注（覆盖默认说明）
  sourceUrl: string; // 数据来源
  sourceLabel: string;
  verifyStatus: VerifyStatus;
  tier?: Tier; // 缺省 = deep（既有 20 项精核档案）
}

export const categories = [
  "创新创业/综合",
  "计算机与软件",
  "电子信息/通信",
  "自动化/机器人",
  "机械/车辆/航空",
  "土建/环境/化工",
  "数学/统计/物理",
  "经管/金融/财会",
  "外语/人文",
  "设计/艺术/传媒",
  "生命/医学/农学",
  "综合素养/职教",
] as const;

const CATALOG_URL = "https://www.sdaeu.edu.cn/jwc/info/1047/2528.htm";
const CATALOG_LABEL = "S1 竞赛目录（含官网链接的转载页）";
const RULE_NOTE = "历届公开章程稳定条款；报名以当年官方通知为准";

const deepCompetitions: Competition[] = [
  {
    slug: "zggj-dxs-cxcy-ds",
    name: "中国国际大学生创新大赛（原\"互联网+\"大学生创新创业大赛）",
    category: "创新创业/综合",
    interestTags: ["创新创业/综合"],
    suitableMajors: ["全专业"],
    crossDiscipline: true,
    organizer: "教育部等主办单位（详见目录原文）",
    level: "国家级 A 类",
    intro: "我国覆盖面最广的双创赛事。2025 年 5,673 所学校、619 万个项目、2,443 万人次参与，高教主赛道分青年创意/初创/成长组。",
    participation: {
      text: "全日制在校大学生（本、专科均可，不含在职）及毕业 5 年内的毕业生，以团队形式参赛",
      source: RULE_NOTE,
    },
    conditions: [
      {
        kind: "enrollment",
        label: "参赛形式",
        value: "团队参赛（含负责人在内多人组队）",
        source: RULE_NOTE,
      },
    ],
    editionNote: null,
    officialUrl: "https://cy.ncss.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "tiaozhanbei-kewai",
    name: "\"挑战杯\"全国大学生课外学术科技作品竞赛",
    category: "创新创业/综合",
    interestTags: ["创新创业/综合", "数学/统计/物理"],
    suitableMajors: ["理工科", "哲学社会科学", "自然科学"],
    crossDiscipline: true,
    organizer: "共青团中央、教育部、中国科学院、中国工程院等 38 家单位",
    level: "国家级 A 类",
    intro: "被誉为中国大学生科技创新\"奥林匹克\"，每两年一届；第十九届吸引 2,700 余所高校、300 多万名学生参赛。",
    participation: {
      text: "全日制在校大学生（本科生、硕博研究生），作品可个人或集体完成",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.tiaozhanbei.net/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "quanguo-dxs-shuxue-jianmo",
    name: "全国大学生数学建模竞赛",
    category: "数学/统计/物理",
    interestTags: ["数学/统计/物理", "计算机与软件"],
    suitableMajors: ["数学", "计算机", "经管", "工科各专业"],
    crossDiscipline: true,
    organizer: "中国科学技术协会",
    level: "国家级 A 类",
    intro: "规模最大的基础学科竞赛之一。2026 年 1,963 所院校、超 26 万人参赛；3 人组队连续三天完成建模论文。",
    participation: {
      text: "全日制在校大学生（本科生入本科组、专科生入专科组）",
      source: RULE_NOTE,
    },
    conditions: [
      { kind: "teamSize", label: "队伍规模", value: "3 人一队", source: RULE_NOTE },
    ],
    editionNote: null,
    officialUrl: "http://www.mcm.edu.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "quanguo-dxs-dianzi-sheji",
    name: "全国大学生电子设计竞赛",
    category: "电子信息/通信",
    interestTags: ["电子信息/通信", "自动化/机器人"],
    suitableMajors: ["电子信息", "通信工程", "自动化", "计算机"],
    crossDiscipline: false,
    organizer: "全国大学生电子设计竞赛组委会（行业企业参与举办）",
    level: "国家级 A 类",
    intro: "电子类含金量最高赛事，赛题含电源、仪器仪表、无线通信等九类；2025 年 1,161 所院校、67,758 名学生参赛。",
    participation: {
      text: "全日制在校本科生、研究生及高职高专学生（按对应组别参赛）",
      source: RULE_NOTE,
    },
    conditions: [
      { kind: "teamSize", label: "队伍规模", value: "3 人一队", source: RULE_NOTE },
    ],
    editionNote: "2026 年区域赛 8 月 19–22 日于成都信息工程大学举行（目录转载页记载）",
    officialUrl: "http://www.nuedcchina.com/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "quanguo-dxs-zhineng-qiche",
    name: "全国大学生智能汽车竞赛",
    category: "自动化/机器人",
    interestTags: ["自动化/机器人", "电子信息/通信"],
    suitableMajors: ["自动化", "电子信息", "计算机", "机械"],
    crossDiscipline: true,
    organizer: "全国大学生智能汽车竞赛专家组",
    level: "国家级 A 类",
    intro: "以智能车为载体的多学科交叉赛事，考察控制、传感、图像识别与机械设计的综合能力，竞赛分组别设线上/线下多种赛制。",
    participation: {
      text: "全日制在校大学生（本科生、研究生），以队伍为单位参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.eepw.com.cn/event/action/freescale_car2012/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "zhongguo-dxs-jisuanji-sheji",
    name: "中国大学生计算机设计大赛",
    category: "计算机与软件",
    interestTags: ["计算机与软件", "设计/艺术/传媒"],
    suitableMajors: ["计算机", "数字媒体", "人工智能", "设计类"],
    crossDiscipline: true,
    organizer: "中国计算机学会高校计算机教育研究会等（详见目录原文）",
    level: "国家级 A 类",
    intro: "作品类与信息技能类双轨制，覆盖软件应用、数字媒体、人工智能实践等方向，是计算机与艺术交叉的代表赛事。",
    participation: {
      text: "全日制在校大学生（2026 届及以后年级可按当年规程参赛），以队伍为单位提交作品",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://jsjds.blcu.edu.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "lanqiao-bei",
    name: "蓝桥杯全国软件和信息技术专业人才大赛",
    category: "计算机与软件",
    interestTags: ["计算机与软件"],
    suitableMajors: ["计算机", "软件工程", "电子信息"],
    crossDiscipline: false,
    organizer: "工业和信息化部人才交流中心",
    level: "国家级（工信部人才交流中心主办）",
    intro: "IT 类大规模程序设计大赛，含 C/C++、Java、Python、嵌入式、EDA 等科目；省赛—国赛两级赛制。",
    participation: {
      text: "全日制在校大学生（本科、研究生、高职高专按组别参赛）",
      source: RULE_NOTE,
    },
    conditions: [
      { kind: "enrollment", label: "参赛形式", value: "个人赛（非团队）", source: RULE_NOTE },
    ],
    editionNote: null,
    officialUrl: "http://dasai.lanqiao.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "acm-icpc",
    name: "ACM-ICPC 国际大学生程序设计竞赛",
    category: "计算机与软件",
    interestTags: ["计算机与软件"],
    suitableMajors: ["计算机", "软件工程"],
    crossDiscipline: false,
    organizer: "ICPC 基金会",
    level: "国际级",
    intro: "全球最具影响力的大学生程序设计竞赛，每队 3 人 1 台计算机限时解题；含亚洲区域赛、邀请赛等多种赛制。",
    participation: {
      text: "全日制在校大学生（本科生、研究生），以学校为单位组队报名",
      source: RULE_NOTE,
    },
    conditions: [
      { kind: "teamSize", label: "队伍规模", value: "3 人一队", source: RULE_NOTE },
    ],
    editionNote: null,
    officialUrl: "https://acm.cumt.edu.cn/",
    officialUrlNote:
      "目录所载链接可达性检测返回 404（2026-12-30）；ICPC 报名以本校计算机学院/教练渠道及 ICPC 官网为准",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "fuwu-waibao",
    name: "中国大学生服务外包创新创业大赛",
    category: "计算机与软件",
    interestTags: ["计算机与软件", "经管/金融/财会"],
    suitableMajors: ["计算机", "经管", "外语", "设计类"],
    crossDiscipline: true,
    organizer: "教育部、无锡市人民政府等（详见目录原文）",
    level: "国家级 A 类",
    intro: "企业真实命题制，A 类完全开发/B 类模拟外包/C 类创业规划三赛道，鼓励跨专业组队。",
    participation: {
      text: "全日制在校大学生（本科、研究生及高职学生），跨专业组队参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.fwwb.org.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "huawei-ict",
    name: "华为ICT大赛",
    category: "电子信息/通信",
    interestTags: ["电子信息/通信", "计算机与软件"],
    suitableMajors: ["通信", "计算机", "电子信息"],
    crossDiscipline: false,
    organizer: "华为技术有限公司",
    level: "国家级（行业主办，目录在册）",
    intro: "华为联合高校举办的 ICT 领域赛事，分网络、云、计算、基础软件等赛道，全球赛制。",
    participation: {
      text: "高校在校学生（以华为 ICT 学院注册院校学生为主，详见当年规程）",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl:
      "https://e.huawei.com/cn/talent/ict-academy/#/ict-contest?compId=85131973",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "daguang-sai",
    name: "全国大学生广告艺术大赛（大广赛）",
    category: "设计/艺术/传媒",
    interestTags: ["设计/艺术/传媒"],
    suitableMajors: ["广告学", "设计学", "影视", "新闻传播", "营销"],
    crossDiscipline: true,
    organizer: null,
    level: "国家级 A 类",
    intro: "规模最大的大学生艺术设计类竞赛之一，真实品牌命题，平面、视频、动画、交互、文案多类别投稿。",
    participation: {
      text: "全日制在校大学生（含研究生），个人或小组参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.sun-ada.net/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "waiyanshe-guocai-bei",
    name: "\"外研社·国才杯\"\"理解当代中国\"全国大学生外语能力大赛",
    category: "外语/人文",
    interestTags: ["外语/人文"],
    suitableMajors: ["英语", "翻译", "非通用语种", "多语种可跨专业"],
    crossDiscipline: true,
    organizer: "中国外语测评中心、外语教学与研究出版社等（详见目录原文）",
    level: "国家级 A 类",
    intro: "外语类第一梯队赛事，设演讲、写作、阅读、翻译、口述笔述、国际胜任力等多个比赛项目，覆盖多个语种。",
    participation: {
      text: "全日制在校大学生（本科、研究生按组别参赛）",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: "2026 年 9 月 26–27 日总决赛于大连理工大学举行（目录转载页记载）",
    officialUrl: "http://uchallenge.unipus.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "21shiji-bei",
    name: "\"21世纪杯\"全国英语演讲比赛",
    category: "外语/人文",
    interestTags: ["外语/人文"],
    suitableMajors: ["英语", "翻译", "涉外专业", "英语好即可跨专业"],
    crossDiscipline: true,
    organizer: "中国日报（21世纪报社）",
    level: "国家级（中央重点新闻单位主办）",
    intro: "国内历史最久、影响力最大的英语演讲赛事之一，优胜者可代表中国参加国际演讲与辩论类活动。",
    participation: {
      text: "在校大学生及研究生（按大学组别参赛）",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "https://contest.i21st.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "shichang-diaocha",
    name: "全国大学生市场调查与分析大赛",
    category: "经管/金融/财会",
    interestTags: ["经管/金融/财会", "数学/统计/物理"],
    suitableMajors: ["统计学", "市场营销", "经济", "社会学", "数据方向"],
    crossDiscipline: true,
    organizer: null,
    level: "国家级 A 类",
    intro: "市场调查领域权威赛事，个人知识作答+团队调查报告组合赛制，商科社科学生参与度高。",
    participation: {
      text: "全日制在校大学生，分个人知识赛与团队实践赛两个环节",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.china-cssc.org/list-56-1.html",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "sanchuang-sai",
    name: "全国大学生电子商务\"创新、创意及创业\"挑战赛（三创赛）",
    category: "创新创业/综合",
    interestTags: ["创新创业/综合", "经管/金融/财会"],
    suitableMajors: ["电子商务", "经管", "计算机", "全专业可组队"],
    crossDiscipline: true,
    organizer: "全国高校电子商务教育联盟、大学生电子商务\"三创\"教育战略联盟（详见目录原文）",
    level: "国家级 A 类",
    intro: "电商创新创业类代表性赛事，团队提交商业策划与实做方案，门槛友好，适合低年级首赛。",
    participation: {
      text: "全日制在校大学生，以团队为单位参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.3chuang.net/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "yixue-keji-jineng",
    name: "全国大学生医学技术技能大赛",
    category: "生命/医学/农学",
    interestTags: ["生命/医学/农学"],
    suitableMajors: ["临床医学", "护理", "检验", "药学"],
    crossDiscipline: false,
    organizer: "教育部（目录原文明确记载）",
    level: "国家级 A 类",
    intro: "医学领域权重最高的技能赛事，设护理、药学、检验技术、临床综合等赛道，考察综合临床能力。",
    participation: {
      text: "全日制在校医学生（按各赛道对应专业与学历组别参赛）",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: null, // 目录页此项未附官网链接
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "quanguo-dxs-gongcheng-shijian",
    name: "中国大学生工程实践与创新能力大赛",
    category: "机械/车辆/航空",
    interestTags: ["机械/车辆/航空", "自动化/机器人"],
    suitableMajors: ["机械", "能源", "电子", "自动化", "车辆"],
    crossDiscipline: true,
    organizer: "中国工程教育专业认证协会、教育部高等学校机械/能源与动力等教指委（详见目录原文）",
    level: "国家级 A 类",
    intro: "工程训练领域最高赛事，工程基础创新、企业真实命题、难题挑战赛题三大类，覆盖多个工程领域。",
    participation: {
      text: "全日制在校大学生（本科、高职按组别，以队伍为单位参赛）",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.gcxl.edu.cn/new/index.html",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "quanguo-dxs-jiegou-sheji",
    name: "全国大学生结构设计竞赛",
    category: "土建/环境/化工",
    interestTags: ["土建/环境/化工"],
    suitableMajors: ["土木工程", "水利水电", "工程力学", "建筑"],
    crossDiscipline: false,
    organizer: "教育部高等学校土木学科教学指导委员会、中国力学学会（详见目录原文）",
    level: "国家级 A 类",
    intro: "土建类旗舰赛事，大学生用模型材料现场制作结构并加载测试，考察设计、制作与加载综合能力。",
    participation: {
      text: "全日制在校大学生（土木类及相关专业本科、研究生），以队伍为单位参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://www.structurecontest.com/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "huagong-sheji",
    name: "全国大学生化工设计竞赛",
    category: "土建/环境/化工",
    interestTags: ["土建/环境/化工"],
    suitableMajors: ["化学工程", "制药", "环境工程", "新能源化工"],
    crossDiscipline: false,
    organizer: null,
    level: "国家级 A 类",
    intro: "化工领域规模最大竞赛，团队完成一座工厂的完整工艺设计并答辩，全国 400 余所高校参与。",
    participation: {
      text: "全日制在校化工类及相关专业大学生，以团队为单位参赛",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://iche.zju.edu.cn/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
  {
    slug: "tongji-jianmo",
    name: "全国大学生统计建模大赛",
    category: "数学/统计/物理",
    interestTags: ["数学/统计/物理", "经管/金融/财会"],
    suitableMajors: ["统计学", "数学", "经济", "数据科学"],
    crossDiscipline: true,
    organizer: null,
    level: "国家级（学会主办，目录在册）",
    intro: "统计应用类代表赛事，围绕社会经济数据完成建模分析报告，是统计与数据方向学生的重要出口。",
    participation: {
      text: "全日制在校大学生，以队伍为单位提交建模论文",
      source: RULE_NOTE,
    },
    conditions: [],
    editionNote: null,
    officialUrl: "http://tjjmds.ai-learning.net/",
    sourceUrl: CATALOG_URL,
    sourceLabel: CATALOG_LABEL,
    verifyStatus: "pending",
  },
];

export const competitions: Competition[] = [...deepCompetitions, ...basicCompetitions];

export function getCompetition(slug: string): Competition | undefined {
  return competitions.find((c) => c.slug === slug);
}
