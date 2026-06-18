# 杏林日课课程数据结构设计

版本：V0.1  
角色视角：中医教育团队 + 产品课程架构 + 前端/后端数据建模  
日期：2026-06-17

## 1. 设计目标

课程数据结构需要同时服务三件事：

1. 教学：保证中医知识循序渐进、概念准确、前后依赖清楚。
2. 产品：支持 Duolingo 式的学习地图、每日任务、闯关、复习、打卡、XP。
3. 安全：所有涉及疾病、方剂、穴位、体质、症状的内容都能被标记、审核和限制，避免变成诊疗建议。

核心原则：

- 一个关卡只教一个小知识点。
- 每个知识点都要有前置依赖和掌握标准。
- 每个题目必须绑定知识点，方便错题复习和掌握度计算。
- 所有内容都要有审核状态和风险等级。
- 方药、穴位、体质类内容必须默认带安全提示。

## 2. 课程层级模型

建议采用 6 层结构：

```text
Course 课程
  └── Stage 阶段
        └── Module 模块
              └── Unit 单元
                    └── Lesson 关卡
                          └── KnowledgePoint 知识点
                                └── Question 题目
```

### 2.1 Course 课程

最高层课程，例如「中医基础入门」。

用途：
- 控制整套课程的定位、目标、适合人群。
- 支持未来多课程，例如「中医诊法入门」「方剂入门」「经络腧穴入门」。

### 2.2 Stage 阶段

学习大阶段，例如：
- 第 0 阶段：入门导览
- 第 1 阶段：中医基础理论
- 第 2 阶段：诊法入门
- 第 3 阶段：中药与方剂入门
- 第 4 阶段：经络腧穴入门
- 第 5 阶段：中医养生与日常应用

用途：
- 形成学习地图的大章节。
- 控制解锁节奏。
- 做阶段测验。

### 2.3 Module 模块

阶段下的主题模块，例如第 1 阶段下：
- 阴阳
- 五行
- 藏象
- 气血津液
- 经络总论
- 病因病机
- 治则治法

用途：
- 组织同一主题下的知识点。
- 支持模块进度、模块小测、模块徽章。

### 2.4 Unit 单元

模块下的教学小单元。例如「阴阳」模块下：
- 阴阳的基本含义
- 阴阳的相互关系
- 阴阳学说在中医中的应用
- 阴阳常见误区

用途：
- 避免模块太大。
- 让内容团队按单元生产课程。

### 2.5 Lesson 关卡

用户实际每天学习的最小闯关单位。每关建议 3-5 分钟。

一关通常包含：
- 1 个主知识点
- 1-2 个辅助知识点
- 1 段概念讲解
- 1 个生活化例子
- 3-5 道练习题
- 1 张知识卡总结

### 2.6 KnowledgePoint 知识点

最重要的原子层。复习、错题、掌握度、知识库都围绕知识点运行。

示例：
- yin_yang_definition：阴阳的基本定义
- yin_yang_relative：阴阳的相对性
- yin_yang_interdependence：阴阳互根互用
- five_phases_generation：五行相生
- zang_xiang_concept：藏象的概念

### 2.7 Question 题目

题目必须绑定一个或多个知识点。

用途：
- 关卡练习
- 模块小测
- 错题本
- 间隔复习
- 掌握度评估

## 3. 核心实体结构

下面用 TypeScript 风格描述，便于后续直接进入前端或后端开发。

```ts
type ContentStatus = 'draft' | 'reviewing' | 'approved' | 'archived';
type RiskLevel = 'low' | 'medium' | 'high';
type LessonStatus = 'locked' | 'available' | 'completed' | 'review_needed' | 'mastered';
type QuestionType =
  | 'single_choice'
  | 'true_false'
  | 'matching'
  | 'ordering'
  | 'fill_blank'
  | 'classification'
  | 'scenario_choice';

interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  audience: string[];
  learningGoals: string[];
  estimatedDays: number;
  dailyMinutes: number;
  stages: Stage[];
  contentStatus: ContentStatus;
  version: string;
}

interface Stage {
  id: string;
  courseId: string;
  order: number;
  title: string;
  description: string;
  unlockRule: UnlockRule;
  modules: Module[];
  assessmentId?: string;
}

interface Module {
  id: string;
  stageId: string;
  order: number;
  title: string;
  description: string;
  learningGoals: string[];
  prerequisiteKnowledgePointIds: string[];
  units: Unit[];
  badge?: Badge;
}

interface Unit {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  description: string;
  lessons: Lesson[];
}
```

## 4. Lesson 关卡结构

```ts
interface Lesson {
  id: string;
  unitId: string;
  order: number;
  title: string;
  shortTitle: string;
  estimatedMinutes: number;
  xpReward: number;
  primaryKnowledgePointId: string;
  supportingKnowledgePointIds: string[];
  prerequisiteLessonIds: string[];
  lessonBlocks: LessonBlock[];
  questionIds: string[];
  summaryCardId: string;
  safetyNotice?: SafetyNotice;
  unlockRule: UnlockRule;
  contentStatus: ContentStatus;
  review: ContentReview;
}

type LessonBlock =
  | ConceptBlock
  | ExampleBlock
  | CompareBlock
  | MemoryHookBlock
  | MiniQuizBlock;

interface ConceptBlock {
  type: 'concept';
  title: string;
  body: string;
  keyTerms: string[];
}

interface ExampleBlock {
  type: 'example';
  title: string;
  body: string;
  everydayAnalogy?: string;
}

interface CompareBlock {
  type: 'compare';
  title: string;
  pairs: Array<{
    left: string;
    right: string;
    explanation: string;
  }>;
}

interface MemoryHookBlock {
  type: 'memory_hook';
  body: string;
}

interface MiniQuizBlock {
  type: 'mini_quiz';
  questionIds: string[];
}
```

### 4.1 Lesson 设计要求

每个关卡必须定义：

- 学习目标：用户学完能说清什么。
- 主知识点：只允许 1 个。
- 前置知识点：避免跳学。
- 常见误区：中医概念很容易被字面化或玄学化，必须显式纠偏。
- 题目：至少 3 道。
- 总结卡：形成知识库沉淀。
- 风险等级：涉及疾病、方药、穴位、体质时必须标记。

## 5. KnowledgePoint 知识点结构

```ts
interface KnowledgePoint {
  id: string;
  title: string;
  aliases: string[];
  category:
    | 'basic_theory'
    | 'diagnostics'
    | 'herbology'
    | 'formula'
    | 'meridian'
    | 'acupoint'
    | 'health_preservation';
  moduleId: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  definitionShort: string;
  definitionFull: string;
  plainLanguageExplanation: string;
  examples: string[];
  commonMisunderstandings: Misunderstanding[];
  prerequisiteKnowledgePointIds: string[];
  relatedKnowledgePointIds: string[];
  masteryCriteria: MasteryCriterion[];
  riskLevel: RiskLevel;
  safetyTags: SafetyTag[];
  contentStatus: ContentStatus;
  review: ContentReview;
}

interface Misunderstanding {
  wrongIdea: string;
  correction: string;
}

interface MasteryCriterion {
  id: string;
  description: string;
  assessmentMethod: 'recognition' | 'recall' | 'classification' | 'application';
}
```

### 5.1 知识点分类建议

```text
basic_theory        基础理论：阴阳、五行、藏象、气血津液
diagnostics         诊法：望闻问切、舌诊、脉诊、八纲辨证
herbology           中药：四气五味、归经、药性类别
formula             方剂：组方逻辑、君臣佐使、经典方
meridian            经络：十二经脉、任督二脉
acupoint            腧穴：穴位定位、概念性作用
health_preservation 养生：节气、起居、饮食、情志
```

## 6. Question 题目结构

```ts
interface Question {
  id: string;
  type: QuestionType;
  prompt: string;
  knowledgePointIds: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  options?: QuestionOption[];
  answer: QuestionAnswer;
  explanation: string;
  wrongAnswerExplanations?: Record<string, string>;
  reviewWeight: number;
  tags: string[];
  riskLevel: RiskLevel;
  contentStatus: ContentStatus;
}

interface QuestionOption {
  id: string;
  text: string;
}

type QuestionAnswer =
  | { optionId: string }
  | { optionIds: string[] }
  | { text: string }
  | { pairs: Array<{ left: string; right: string }> }
  | { orderedIds: string[] };
```

### 6.1 MVP 题型建议

1. 判断题：适合纠正常见误区。
2. 单选题：适合概念辨析。
3. 配对题：适合阴阳、五行、脏腑功能等。
4. 归类题：适合属性分类，例如寒热、动静、升降。
5. 排序题：适合学习路径、逻辑关系。

暂缓题型：
- 舌象识别题：需要图片版权和医学审核。
- 穴位拖拽题：需要高质量人体图和安全提示。
- 方剂应用情景题：容易靠近诊疗建议，后期再做。

## 7. KnowledgeCard 知识卡结构

```ts
interface KnowledgeCard {
  id: string;
  knowledgePointId: string;
  title: string;
  oneLineSummary: string;
  explanation: string;
  example: string;
  commonMistake: string;
  relatedCardIds: string[];
  practiceQuestionIds: string[];
  safetyNotice?: SafetyNotice;
  contentStatus: ContentStatus;
}
```

知识卡是知识库展示的核心。它不应只是课文复制，而应是“复习友好”的结构：

- 一句话解释
- 稍长解释
- 一个例子
- 一个常见误区
- 相关概念
- 去练习

## 8. 安全与审核结构

```ts
type SafetyTag =
  | 'education_only'
  | 'mentions_disease'
  | 'mentions_symptom'
  | 'mentions_herb'
  | 'mentions_formula'
  | 'mentions_acupoint'
  | 'mentions_constitution'
  | 'no_self_diagnosis'
  | 'no_self_medication';

interface SafetyNotice {
  level: RiskLevel;
  message: string;
  displayMode: 'inline' | 'modal' | 'footer';
  required: boolean;
}

interface ContentReview {
  reviewerRole: 'editor' | 'tcm_expert' | 'medical_safety' | 'legal';
  reviewerName?: string;
  reviewedAt?: string;
  notes?: string;
  status: ContentStatus;
}
```

### 8.1 风险等级建议

low：
- 阴阳、五行、整体观等基础理论。

medium：
- 体质、舌诊、脉诊、病因病机、情志、饮食养生。

high：
- 方剂、中药、穴位、疾病、症状、治疗原则。

high 内容规则：
- 必须显示安全提示。
- 必须经过中医专业顾问和医疗安全复核。
- 不能出现“适用于你”“推荐使用”“可治疗”等个体化表达。

## 9. 解锁规则结构

```ts
interface UnlockRule {
  type:
    | 'always'
    | 'previous_lesson_completed'
    | 'module_completed'
    | 'assessment_passed'
    | 'mastery_threshold';
  requiredIds?: string[];
  threshold?: number;
}
```

示例：

```json
{
  "type": "previous_lesson_completed",
  "requiredIds": ["lesson_yin_yang_definition"]
}
```

## 10. 用户学习进度结构

课程内容是静态数据，用户进度是动态数据，二者要分开。

```ts
interface UserCourseProgress {
  userId: string;
  courseId: string;
  currentLessonId: string;
  completedLessonIds: string[];
  unlockedLessonIds: string[];
  totalXp: number;
  streakDays: number;
  lastStudiedAt: string;
  dailyGoalMinutes: number;
}

interface UserKnowledgeMastery {
  userId: string;
  knowledgePointId: string;
  masteryScore: number;
  status: 'new' | 'learning' | 'review_needed' | 'familiar' | 'mastered';
  correctCount: number;
  wrongCount: number;
  lastReviewedAt?: string;
  nextReviewAt?: string;
}

interface UserQuestionAttempt {
  userId: string;
  questionId: string;
  lessonId?: string;
  selectedAnswer: unknown;
  isCorrect: boolean;
  answeredAt: string;
  responseTimeMs: number;
}
```

## 11. 复习调度结构

```ts
interface ReviewTask {
  id: string;
  userId: string;
  knowledgePointId: string;
  source: 'wrong_answer' | 'scheduled_review' | 'manual_bookmark' | 'module_review';
  dueAt: string;
  priority: 1 | 2 | 3 | 4 | 5;
  questionIds: string[];
  completedAt?: string;
}
```

### 11.1 MVP 复习规则

- 首次答错：24 小时内复习。
- 同一知识点答错 2 次：进入重点复习。
- 连续答对 3 次：掌握度提升。
- 7 天未复习：进入轻复习池。
- 今日复习总时长默认不超过 10 分钟。

## 12. 首发课程样例 JSON

下面是一个可直接给前端使用的精简样例。

```json
{
  "id": "course_tcm_foundation_001",
  "title": "中医基础入门",
  "subtitle": "每天 10 分钟，系统理解中医基础理论",
  "dailyMinutes": 10,
  "estimatedDays": 45,
  "stages": [
    {
      "id": "stage_intro",
      "order": 0,
      "title": "入门导览",
      "description": "建立中医整体观，理解中医是一套认识人体与健康的理论系统。",
      "modules": [
        {
          "id": "module_tcm_worldview",
          "order": 1,
          "title": "中医怎么看人体",
          "learningGoals": [
            "理解整体观",
            "理解辨证论治的基本含义",
            "区分知识学习和诊疗建议"
          ]
        }
      ]
    },
    {
      "id": "stage_basic_theory",
      "order": 1,
      "title": "中医基础理论",
      "description": "学习阴阳、五行、藏象、气血津液等基础概念。",
      "modules": [
        {
          "id": "module_yin_yang",
          "order": 1,
          "title": "阴阳",
          "learningGoals": [
            "理解阴阳的相对性",
            "理解阴阳互根互用",
            "理解阴阳消长转化"
          ],
          "units": [
            {
              "id": "unit_yin_yang_basic",
              "order": 1,
              "title": "阴阳的基本含义",
              "lessons": [
                {
                  "id": "lesson_yin_yang_definition",
                  "order": 1,
                  "title": "阴阳不是两个固定东西",
                  "estimatedMinutes": 4,
                  "xpReward": 10,
                  "primaryKnowledgePointId": "kp_yin_yang_definition",
                  "questionIds": [
                    "q_yin_yang_definition_001",
                    "q_yin_yang_definition_002",
                    "q_yin_yang_definition_003"
                  ]
                },
                {
                  "id": "lesson_yin_yang_interdependence",
                  "order": 2,
                  "title": "阴阳的相互依存",
                  "estimatedMinutes": 5,
                  "xpReward": 10,
                  "primaryKnowledgePointId": "kp_yin_yang_interdependence",
                  "prerequisiteLessonIds": ["lesson_yin_yang_definition"]
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

## 13. 样例知识点

```json
{
  "id": "kp_yin_yang_definition",
  "title": "阴阳的基本定义",
  "aliases": ["阴阳", "阴阳学说"],
  "category": "basic_theory",
  "moduleId": "module_yin_yang",
  "difficulty": 1,
  "definitionShort": "阴阳是描述事物相对属性和动态关系的一组概念。",
  "definitionFull": "阴阳不是两个具体物质，而是一种观察和归纳事物属性关系的方法。通常明亮、温热、活动、上升、外向等属性偏阳；晦暗、寒凉、静止、下降、内守等属性偏阴。",
  "plainLanguageExplanation": "阴阳更像是一种比较方式。它帮助我们理解事物之间的相对关系，而不是给事物贴一个永远不变的标签。",
  "examples": [
    "白天相对夜晚偏阳，夜晚相对白天偏阴。",
    "动相对静偏阳，静相对动偏阴。"
  ],
  "commonMisunderstandings": [
    {
      "wrongIdea": "阴阳是两个固定物质。",
      "correction": "阴阳不是固定物质，而是相对属性和动态关系。"
    },
    {
      "wrongIdea": "阳就是好，阴就是不好。",
      "correction": "阴阳没有好坏之分，二者都不可缺少。"
    }
  ],
  "prerequisiteKnowledgePointIds": [],
  "relatedKnowledgePointIds": [
    "kp_yin_yang_relative",
    "kp_yin_yang_interdependence"
  ],
  "masteryCriteria": [
    {
      "id": "mc_yin_yang_001",
      "description": "能判断阴阳不是固定物质。",
      "assessmentMethod": "recognition"
    },
    {
      "id": "mc_yin_yang_002",
      "description": "能将热/寒、动/静、明/暗进行基础归类。",
      "assessmentMethod": "classification"
    }
  ],
  "riskLevel": "low",
  "safetyTags": ["education_only"],
  "contentStatus": "approved"
}
```

## 14. 样例题目

```json
{
  "id": "q_yin_yang_definition_001",
  "type": "single_choice",
  "prompt": "“阴阳”在中医里更接近哪一种理解？",
  "knowledgePointIds": ["kp_yin_yang_definition"],
  "difficulty": 1,
  "options": [
    { "id": "a", "text": "两个固定物质" },
    { "id": "b", "text": "一组相对属性关系" },
    { "id": "c", "text": "一种疾病名称" }
  ],
  "answer": { "optionId": "b" },
  "explanation": "阴阳不是固定物质，而是用来描述相对属性和动态关系的概念。",
  "wrongAnswerExplanations": {
    "a": "这是常见误区。阴阳不是两个具体物质。",
    "c": "阴阳属于基础理论概念，不是疾病名称。"
  },
  "reviewWeight": 3,
  "tags": ["concept", "common_misunderstanding"],
  "riskLevel": "low",
  "contentStatus": "approved"
}
```

## 15. 推荐文件拆分

前端 MVP 可以先用本地 JSON 文件：

```text
src/data/
  courses.json
  stages.json
  modules.json
  units.json
  lessons.json
  knowledgePoints.json
  questions.json
  knowledgeCards.json
```

后端阶段可以迁移成数据库表：

```text
courses
stages
modules
units
lessons
lesson_blocks
knowledge_points
questions
knowledge_cards
content_reviews
user_course_progress
user_knowledge_mastery
user_question_attempts
review_tasks
```

## 16. MVP 最小可落地版本

如果只做第一版真实 MVP，建议先实现这些实体：

1. Course
2. Module
3. Lesson
4. LessonBlock
5. KnowledgePoint
6. Question
7. KnowledgeCard
8. UserCourseProgress
9. UserKnowledgeMastery
10. ReviewTask

可以暂时弱化 Stage 和 Unit，但不建议删除。它们是后续课程规模变大时避免混乱的关键。

## 17. 给内容团队的生产模板

每个关卡生产时填写：

```text
关卡标题：
所属模块：
主知识点：
前置知识点：
学习目标：

概念解释：
生活化例子：
常见误区：
一句话总结：

练习题 1：
练习题 2：
练习题 3：

风险等级：
安全提示：
审核人：
```

## 18. 结论

「杏林日课」的课程系统不应该只是一组文章或视频列表，而应该是一个以知识点为核心的学习网络。

推荐的核心建模方式是：

```text
课程路径负责“学什么顺序”
知识点负责“到底掌握什么”
题目负责“如何验证掌握”
复习任务负责“什么时候再练”
安全标签负责“哪些内容必须谨慎展示”
```

这样后续无论做学习地图、错题本、知识库、AI 学习助教、CMS 审核后台，都会有稳定的数据基础。

