export const agents = [
  {
    id: 'cli',
    label: 'Codex CLI',
    compact: 'Codex CLI',
    url: 'https://developers.openai.com/codex/cli/slash-commands/',
  },
  {
    id: 'app',
    label: 'Codex App',
    compact: 'Codex App',
    url: 'https://learn.chatgpt.com/docs/reference/slash-commands',
  },
  {
    id: 'agy',
    label: 'Antigravity CLI',
    compact: 'agy',
    url: 'https://antigravity.google/docs/cli/reference/',
  },
  {
    id: 'claude',
    label: 'Claude Code CLI',
    compact: 'Claude',
    url: 'https://code.claude.com/docs/en/commands',
  },
] as const;

export type Agent = (typeof agents)[number]['id'];
export interface Command {
  name: string;
  title: string;
  scenario: string;
  details: Partial<Record<Agent, string>>;
}

// Keep the scenario shared, but scope arguments and aliases to the client that accepts them.
function cmd(
  name: string,
  title: string,
  scenario: string,
  details: Command['details'],
): Command {
  return { name, title, scenario, details };
}

export const groups = [
  {
    title: '用量与状态',
    icon: 'chart',
    commands: [
      cmd(
        'usage',
        '查看用量与额度',
        '准备跑长任务，想知道最近用了多少 token、还剩多少额度，或何时重置。',
        {
          cli: '打开用量菜单，选 View analytics 查看账号的 token 历史。`/usage daily`、`/usage weekly` 和 `/usage cumulative` 分别按日、周和累计查看。符合条件时还可兑换一次限额重置。',
          app: '用 ChatGPT 登录后，可从这里打开用量与账单设置。想看当前对话的上下文占用和速率限制，用 `/status`。',
          agy: '按模型组显示订阅额度余量。可查看 5 小时和每周窗口各剩百分之几，以及服务端提供的重置时间。别名 `/quota`，额外点数见 `/credits`。',
          claude:
            '汇总会话成本、套餐限额和活动统计，具体字段随计费方式变化。`/cost` 打开同一面板，`/stats` 直接进入统计页。',
        },
      ),
      cmd(
        'status',
        '检查当前会话',
        '模型表现或权限和预期不符，先确认这个会话实际使用的配置。',
        {
          cli: '列出当前模型、审批策略、可写目录、token 与上下文用量。可用 `/copy` 复制单项或整份状态。',
          app: '显示对话 ID、上下文使用量和速率限制，便于定位某一次对话。',
          claude:
            '打开设置中的 Status 页，检查版本、模型、账号与连接状态。要看上下文分布，用 `/context`。',
        },
      ),
      cmd(
        'context',
        '分析上下文占用',
        '对话还不长却快占满窗口，想找出占空间的文件、消息或工具。',
        {
          agy: '打开上下文用量可视化面板，查看窗口占用，再决定是否执行 `/compact`。',
          claude:
            '用彩色网格按来源展示占用，提供优化建议。`/context all` 可进一步展开明细。',
        },
      ),
      cmd(
        'credits',
        '查看 AI 点数',
        '订阅额度快耗尽，想确认还有多少额外点数。',
        {
          agy: '显示剩余 AI credits 和购买入口。模型组的周期限额单独列在 `/usage`。',
        },
      ),
      cmd(
        'rate-limit-options',
        '查看限额处理方式',
        '请求因为达到套餐上限被拦下，希望安排后续执行。',
        {
          claude:
            '可选择等额度重置后自动继续、使用额外点数或升级套餐。触及上限时也可能自动弹出。',
        },
      ),
      cmd(
        'usage-credits',
        '配置额外用量',
        '经常触及计划上限，需要调整额外用量预算。',
        {
          claude:
            '打开浏览器中的计费设置。没有账单权限的团队成员可向管理员申请点数。',
        },
      ),
      cmd(
        'insights',
        '生成使用报告',
        '复盘近期在哪些项目反复返工，寻找更省时的协作方式。',
        {
          claude:
            '分析本机近期会话，生成 HTML 报告，展示工作模式、协作障碍和建议。',
        },
      ),
      cmd('notifications', '查看会话通知', '错过了短暂弹出的登录或连接提醒。', {
        claude:
          '汇总本次会话的通知，可定位即将过期的登录和需要认证的 MCP 服务。',
      }),
      cmd('warnings', '回看警告', '启动时闪过了配置警告，想找回原文。', {
        cli: '调出本次会话保留的警告与诊断信息，便于逐项排查。',
      }),
    ],
  },
  {
    title: '会话与上下文',
    icon: 'chat',
    commands: [
      cmd('new', '新建对话', '切换任务，希望新问题不继承之前的讨论。', {
        cli: '在同一终端开新对话，保留屏幕上的旧内容。可用 `/new 修复登录` 同时命名。',
        app: '在当前本地工作区开启空白对话，入口取决于工作区状态。',
        agy: '是 `/clear` 的别名，同时清屏并重置当前对话上下文。',
        claude: '是 `/clear` 的别名，传入的名字标记上一段对话。',
      }),
      cmd(
        'clear',
        '清空当前上下文',
        '开始独立问题，避免前一轮的假设影响回答。',
        {
          cli: '清屏并新开对话。若希望旧输出仍能向上翻阅，用 `/new`。',
          agy: '清空终端显示和活动对话上下文，也可以输入 `/new`。',
          claude:
            '开启空白会话。`/clear 登录排查` 会给旧会话命名，之后可用 `/resume` 找回。也支持 `/reset`、`/new`。',
        },
      ),
      cmd(
        'compact',
        '压缩对话',
        '上下文即将用尽，还需要保留已做的决定继续工作。',
        {
          cli: '把已有对话浓缩为摘要，释放上下文空间。只想回顾进度时用 `/recap`。',
          app: '在当前对话中压缩上下文，继续使用原对话。',
          agy: '生成压缩检查点，可在命令后附上压缩完成后要继续处理的消息。',
          claude:
            '可指定摘要重点，例如 `/compact 保留接口约定和失败测试`，让后续工作沿用这些信息。',
        },
      ),
      cmd(
        'autocompact',
        '调整自动压缩阈值',
        '长任务总在不合适的时机压缩，想改变触发窗口。',
        {
          claude:
            '`/autocompact 500k` 指定 token 窗口大小并保存到用户设置，`/autocompact auto` 恢复模型推荐值。',
        },
      ),
      cmd('recap', '回顾对话进度', '隔天回来，需要快速想起上次做到哪里。', {
        cli: '空闲时按需生成对话摘要，即使关掉自动回顾也可使用。保留原上下文。',
        claude: '生成一行会话摘要，适合快速辨认多个终端里的任务。',
      }),
      cmd('resume', '恢复历史会话', '关掉终端后，想接着之前的任务做。', {
        cli: '从保存的会话列表选择记录，在当前 CLI 中继续。',
        agy: '打开对话选择器载入历史线程。也可用 `/switch` 或 `/conversation`。',
        claude:
          '可直接带会话名或 ID，也可打开选择器。选中运行中的后台会话会切换连接。别名 `/continue`。',
      }),
      cmd(
        'fork',
        '从当前进度分叉',
        '同一问题有两种实现思路，希望保留原对话并行尝试。',
        {
          cli: '从当前记录复制出一段新对话，保留原会话。需要隔离文件时另用 `/worktree`。',
          app: '可把本地对话复制到新的本地对话或独立 Git 工作树。',
          agy: '可用 `/fork 项目ID` 把分支放进另一个项目，也接受 `/branch`。',
          claude:
            '复制到新的后台会话，当前终端仍留在原对话。附上提示词即可让副本立即开工。前台分叉用 `/branch`。',
        },
      ),
      cmd(
        'branch',
        '创建会话分支',
        '需要在另一个对话里试验，暂时不改主线讨论。',
        {
          agy: '与 `/fork` 相同，可指定目标项目。',
          claude:
            '以当前进度创建新对话，可附上分支名。需要让副本在后台工作则用 `/fork`。',
        },
      ),
      cmd(
        'rewind',
        '回到历史节点',
        '前几轮方向错了，想从某一条消息重新开始。',
        {
          agy: '选择之前的消息回退对话历史。别名 `/undo`。文件状态需要另行确认。',
          claude:
            '可分别恢复对话、受检查点跟踪的代码或两者，也能从选定消息开始总结。别名 `/checkpoint`、`/undo`。',
        },
      ),
      cmd('side', '打开侧边对话', '主任务还在进行，想临时追问一个细节。', {
        cli: '用 `/side 解释失败原因` 启动临时对话，支持 `/btw`。评审中或已在侧对话内时不可用。',
        app: '打开临时侧对话，主对话继续执行。适合同时确认一个假设。',
      }),
      cmd('btw', '临时插问', '读到陌生术语，希望单独问一句又不打断任务。', {
        cli: '与 `/side` 相同，打开独立侧对话，能继续追问。',
        agy: '在后台处理插问，用 `/copy btw` 可以单独复制最近一次插问的答案。',
        claude: '借用当前会话上下文回答，问答不写进主对话历史。',
      }),
      cmd(
        'rename',
        '重命名会话',
        '多个终端都在改同一项目，需要按任务找回记录。',
        {
          cli: '直接输入 `/rename 缓存优化`，省略名称时打开命名提示。',
          app: '在桌面端修改当前对话标题，方便从侧栏识别。',
          agy: '在命令后填写新名称，修改当前线程标题。',
          claude: '会话名同步显示在提示栏。省略名称时会根据历史自动生成。',
        },
      ),
      cmd('archive', '归档会话', '项目已结束，希望收起记录供日后查阅。', {
        cli: '从活动列表移除当前会话，保留对话记录。',
        app: '归档当前对话，收起侧栏中暂时用不到的工作。',
      }),
      cmd('pin', '置顶对话', '要频繁回到一段长期维护的对话。', {
        app: '在支持此操作的对话中，切换置顶与取消置顶。',
      }),
      cmd('delete', '永久删除会话', '确认当前会话及其派生记录都无需保留。', {
        cli: '永久删除当前会话记录及其子会话。只想整理活动列表时用 `/archive`。',
      }),
      cmd('copy', '复制回答', '需要把输出中的结论或代码带到编辑器。', {
        cli: '选择回答、代码块或引文，也能复制状态字段。Ctrl + O 可直接复制最近完成的回答。',
        agy: '默认复制最新回答，`/copy 2` 复制倒数第二条，`/copy btw` 复制插问回复。',
        claude: '复制最近的回复，可用序号选择更早的回答，例如 `/copy 2`。',
      }),
      cmd(
        'export',
        '导出会话记录',
        '准备交接工作，希望保留可离线查阅的对话。',
        {
          cli: '当前轮结束后导出 Markdown，可复制或用 `/export session.md` 直接写文件。',
          claude:
            '以纯文本导出，`/export notes.txt` 可指定文件名。分享前检查敏感信息。',
        },
      ),
      cmd('exit', '退出终端会话', '工作结束，需要回到 shell。', {
        cli: '退出交互界面，与 `/quit` 相同。先确认重要修改已经保存。',
        agy: '关闭终端界面并返回 shell，也支持 `/quit`。要保留服务器上的运行任务用 `/detach`。',
        claude:
          '退出 CLI。若连接的是后台会话，仅断开连接，任务仍会继续。别名 `/quit`。',
      }),
    ],
  },

  {
    title: '模型与规划',
    icon: 'brain',
    commands: [
      cmd(
        'model',
        '切换模型',
        '日常修改想用轻量模型，复杂排查再提高推理能力。',
        {
          cli: '从可用模型中选择，部分模型可一并调整推理强度。用 `/status` 复核。',
          app: '选择当前对话的模型，推理强度另有 `/reasoning` 入口。',
          agy: '选择会跨会话保留的偏好模型。`/model 模型名 问题` 只为这一次提问换模型。',
          claude:
            '`/model` 打开选择器，也可直接填模型名。选择会作为新会话的默认值。',
        },
      ),
      cmd(
        'effort',
        '调整推理强度',
        '同一个模型需要在响应速度与深入分析之间取舍。',
        {
          agy: '查看或设置强度，例如 `/effort high`。从 low 到 max 的可用档位取决于模型。',
          claude:
            '`/effort status` 查看当前值，`/effort auto` 恢复自动选择，也可指定模型支持的档位。',
        },
      ),
      cmd(
        'reasoning',
        '选择推理级别',
        '不换模型，只想让当前对话更深入地推敲方案。',
        {
          app: '打开当前对话的推理强度选择器，选项随模型变化。Codex CLI 的相近入口是 `/model`。',
        },
      ),
      cmd('fast', '切换快速模式', '密集迭代小改动，希望缩短每轮等待时间。', {
        cli: '模型提供 Fast 服务档时才显示此命令，切换后保存偏好。',
        app: '对支持的模型开启或关闭快速服务档。',
        claude:
          '可直接指定 `/fast on` 或 `/fast off`，快速模式可能产生额外费用。',
      }),
      cmd('plan', '先制定计划', '跨模块改动前，先澄清范围、风险和验证步骤。', {
        cli: '进入计划模式，可带任务描述，如 `/plan 拆分登录模块`。正在执行时需等当前任务结束。',
        app: '切换计划模式，适合在桌面端审阅多步方案后再开始实现。',
        agy: '探索代码、澄清需求，并生成可审阅的实施计划。可直接跟任务描述。',
        claude:
          '输入任务描述开始规划。本地终端可用 `/plan open` 在侧栏或编辑器查看计划。',
      }),
      cmd(
        'goal',
        '设置持续目标',
        '目标可以明确验收，例如迁移所有调用点并让测试通过。',
        {
          cli: '附上目标后持续跟踪。单独输入查看目标，支持 edit、pause、resume、clear 管理生命周期。',
          app: '支持的模型会进入 Persistent 模式，否则进入 Goal 模式。可在命令后直接写目标。',
          agy: '围绕目标自主推进，直到验证已完成。适合验收条件清楚、无需中途决策的任务。',
          claude:
            '跨轮次按完成条件持续工作，单独输入查看当前或最近达成的目标，`/goal clear` 提前解除。',
        },
      ),
      cmd(
        'persistent',
        '开启持续执行',
        '需要桌面端持续推进一项需要多轮处理的任务。',
        {
          app: '在支持的模型上开启 Persistent 模式，后接任务描述。在这些模型上 `/goal` 也可开启此模式。',
        },
      ),
      cmd('grill-me', '逐项澄清需求', '方案还很模糊，希望开工前先理清取舍。', {
        agy: '围绕给定任务逐个提问，每次给出推荐答案，收齐决策后再工作。',
      }),
      cmd(
        'boost',
        '多智能体深入推理',
        '疑难设计有多条可行路线，需要多角度推敲。',
        { agy: '对命令后的任务启动多智能体推理循环，适合检查复杂假设。' },
      ),
      cmd('advisor', '设置顾问模型', '维护仍使用旧版顾问机制的会话。', {
        claude:
          '指定第二个模型在关键步骤提供意见，`/advisor off` 关闭。该功能已弃用，2027 年 1 月起停用。',
      }),
      cmd(
        'thinking',
        '切换思考过程显示',
        '想减少长任务中的滚屏，或展开模型提供的思考文本。',
        {
          agy: '`/thinking on` 或 `/thinking off` 控制流式展示与完成后的展开状态，保存到 showThinking。推理力度由 `/effort` 控制。',
        },
      ),
      cmd('output-style', '切换回答风格', '希望日常代码问答更简短。', {
        claude: '列出可选风格或按名称切换，例如 `/output-style concise`。',
      }),
    ],
  },
  {
    title: '项目与工作区',
    icon: 'folder',
    commands: [
      cmd(
        'init',
        '生成项目指引',
        '首次接手仓库，想让后续会话都知道构建命令和团队约定。',
        {
          cli: '在当前目录生成 `AGENTS.md` 初稿，适合给某个子目录单独定义约定。',
          app: '为所选项目生成 `AGENTS.md` 骨架，可在桌面端检查文件变更。',
          claude: '生成 `CLAUDE.md` 项目指引。可通过 `/memory` 继续编辑。',
        },
      ),
      cmd(
        'project',
        '选择或关联项目',
        '新任务需要归入指定项目，先确定选择会影响哪个范围。',
        {
          app: '选择新对话使用的项目，决定从哪个工作区开始。',
          claude:
            '企业功能，把会话用量归属到指定的 claude.ai 项目，`/project clear` 解除归属。不会切换工作目录。',
        },
      ),
      cmd('projects', '管理项目', '需要新建工作区，或调整现有项目。', {
        agy: '创建和编辑本地项目。在 Remote Agents 会话中管理云端项目。',
      }),
      cmd('chat', '新建无项目对话', '只想讨论通用问题，无需载入项目。', {
        app: '新建对话前选择不关联项目的聊天方式。',
      }),
      cmd('cd', '切换工作目录', '在同一轮排查中从前端转到后端目录。', {
        cli: '空闲的主会话可用 `/cd ../backend` 切换。省略路径时回到主目录。',
        claude:
          '保留对话并改变会话目录，输入部分路径可查找目录。若要同时访问多处，用 `/add-dir`。',
      }),
      cmd(
        'pwd',
        '确认工作目录',
        '运行构建或修改文件前，先确认相对路径的起点。',
        { cli: '打印会话当前目录，也接受 `/cwd`。' },
      ),
      cmd('add-dir', '加入额外目录', '需要同时对照主仓库和另一个本地依赖库。', {
        agy: '把指定路径加入活动工作区，例如 `/add-dir ../sdk`。',
        claude: '为本次会话增加可访问目录，可输入部分路径选择匹配项。',
      }),
      cmd(
        'worktree',
        '使用独立工作树',
        '并行处理两个分支，避免改动落到同一个目录。',
        {
          cli: '在本地 Git 仓库中创建或接续受管理工作树里的会话。',
          app: '将对话放入新的 Git 工作树里运行，方便与本地改动并行。',
        },
      ),
      cmd('local', '使用本地工作区', '需要读取本地尚未提交的改动。', {
        app: '把对话的运行位置选为所选本地项目，执行时使用本机环境。',
      }),
      cmd('cloud', '切到云端运行', '希望把独立任务交给远端环境处理。', {
        app: '在账号支持云执行时将任务放到云端，可用 `/cloud-environment` 选择环境。',
      }),
      cmd(
        'cloud-environment',
        '选择云端环境',
        '同一个项目有多套云端依赖或构建配置。',
        { app: '为对话选择云环境，开工前检查项目、依赖与环境是否匹配。' },
      ),
      cmd(
        'remote-env',
        '设置默认云环境',
        '希望从终端发起的云端任务复用同一套依赖。',
        { claude: '选择以后从 CLI 启动云端会话时默认使用的环境。' },
      ),
      cmd(
        'mention',
        '附加文件',
        '需要精确指出报错涉及的文件，避免同名文件混淆。',
        { cli: '打开文件选择入口，把选定文件作为引用附到接下来的提示中。' },
      ),
      cmd('open', '打开本地文件', '对比变更时想在编辑器中直接检查源文件。', {
        agy: '用系统默认编辑器打开指定路径，例如 `/open README.md`。',
      }),
      cmd('ide', '连接编辑器上下文', '在终端里讨论编辑器中选中的代码。', {
        cli: '带入打开的文件、当前选区等 IDE 上下文，供下一条问题使用。',
        claude: '管理 IDE 集成并检查连接状态，适合排查编辑器和 CLI 未联动。',
      }),
      cmd(
        'ide-context',
        '切换 IDE 上下文共享',
        '只在需要时让桌面对话读取编辑器上下文。',
        { app: '开启或关闭共享 IDE 上下文，配合已连接的编辑器使用。' },
      ),
      cmd(
        'memories',
        '管理记忆读写',
        '希望沿用既有偏好，又不想将临时约定写进长期记忆。',
        {
          cli: '分别配置是否读取已有记忆、是否生成新记忆，设置会影响之后的会话。',
          app: '记忆功能可用时，配置对话是否使用或生成记忆。',
        },
      ),
      cmd('memory', '编辑项目记忆', '检查反复生效的项目约定来自哪里。', {
        claude: '编辑 `CLAUDE.md` 指令文件，查看和管理自动记忆设置。',
      }),
      cmd(
        'learn',
        '沉淀会话经验',
        '刚纠正了一次常见错误，想避免下一次重复说明。',
        { agy: '把纠正意见整理成可审阅的规则或技能提案，确认后长期复用。' },
      ),
      cmd(
        'import',
        '迁移其他工具配置',
        '从另一个编码助手迁移，想复用已有设置。',
        {
          cli: '从 Claude Code 或 Cursor 导入支持的设置、项目和对话，先检查选择的内容。',
          claude:
            '从 Codex、Gemini CLI 或 Cursor 引入配置。`/import codex --dry-run` 可先预览。',
        },
      ),
      cmd(
        'migrate-agent-settings',
        '整合外部配置',
        '切换到 agy 后希望沿用已有的工具和工作流。',
        {
          agy: '发现 Claude Code、Codex、Cursor、Gemini CLI 的 MCP、技能、指令与子代理等，合并到一个 Antigravity 插件。',
        },
      ),
    ],
  },
  {
    title: '代码与评审',
    icon: 'code',
    commands: [
      cmd('diff', '查看代码变更', '提交前确认修改范围，有没有意外改动。', {
        cli: '展示 Git 差异，包括尚未被跟踪的新文件。',
        agy: '打开交互式差异查看器，可按变更、对话轮次或提交检查。',
        claude:
          '浏览当前工作树差异，包括 Claude 已完成的编辑，适合逐文件核对。',
      }),
      cmd(
        'review',
        '发起代码评审',
        '合并前找逻辑漏洞、遗漏分支和可能的回归。',
        {
          cli: '让 Codex 检查工作树，返回问题和建议。用 `/diff` 可再核实具体改动。',
          app: '在评审模式里选择未提交的改动，或与基准分支比较。',
          claude:
            '是 `/code-review` 的别名。`/review 1234` 评审指定 PR，也支持指定分支、路径和评审强度。',
        },
      ),
      cmd(
        'code-review',
        '按范围检查正确性',
        '只想查某个模块，或在评审后让助手跟进修复。',
        {
          claude:
            '默认评审当前 diff。`/code-review high src/` 指定强度与范围，--fix 会改代码，--comment 会向 PR 发布评论。别名 `/review`、`/ship:review`。',
        },
      ),
      cmd('ultrareview', '云端深入评审', '大规模重构需要多位代理独立复查。', {
        claude:
          '在云沙箱中运行多代理评审，可传 PR 或基准分支。等同于 `/code-review ultra`，可能消耗额外点数。',
      }),
      cmd(
        'security-review',
        '检查分支安全风险',
        '登录、权限或敏感数据处理改动即将合并。',
        {
          claude:
            '对比当前分支与 origin 默认分支，检查注入、鉴权与数据暴露等风险。需要 origin 远端。',
        },
      ),
      cmd(
        'simplify',
        '精简代码',
        '功能已通过测试，想消除重复与不必要的复杂度。',
        {
          claude:
            '内置技能检查改动的复用性、质量和效率，并应用改进。可附带关注范围。',
        },
      ),
      cmd('batch', '并行批量修改', '一批相互独立的模块需要统一迁移 API。', {
        claude:
          '先调研并拆分工作，计划获批后让后台子代理在各自工作树中分别实现、测试并提交变更。',
      }),
      cmd(
        'ship',
        '提交并跟进合并请求',
        '准备把本地成果推到远端并持续处理评审。',
        {
          claude:
            '可提交、推送、创建 PR 并评审，然后监控反馈和失败的检查，继续推送修复。会改变远端仓库。',
        },
      ),
      cmd(
        'steward',
        '跟进已有 PR',
        '已经完成评审，只需继续处理 CI 失败和新反馈。',
        {
          claude:
            '在本次会话监控 PR 并推送修复，跳过 `/ship` 的初次评审。`/steward stop` 结束监控，别名 `/ship:steward`。',
        },
      ),
      cmd(
        'autofix-pr',
        '云端跟进修复',
        '希望把当前分支的 PR 交给云端持续跟进。',
        {
          claude:
            '启动云会话，通过 gh 定位当前分支的 PR，根据检查失败和评审意见推送修复，可附加处理要求。',
        },
      ),
      cmd('run', '启动并操作应用', '想直观看到刚刚实现的界面或交互。', {
        claude:
          '内置技能启动项目并实际操作应用，依赖项目的运行环境和启动说明。',
      }),
      cmd(
        'verify',
        '验证变更效果',
        '静态检查通过后，需要确认真实用户操作能得到预期结果。',
        {
          claude:
            '构建、运行并观察应用行为，用运行结果验证改动。可配合 `/run-skill-generator` 补齐项目步骤。',
        },
      ),
      cmd(
        'run-skill-generator',
        '编写项目运行技能',
        '项目启动步骤复杂，每次都需要重复解释。',
        {
          claude:
            '编写项目专用技能，记录如何从干净环境构建、启动和操作应用，供 `/run` 和 `/verify` 复用。',
        },
      ),
      cmd(
        'eval-builder',
        '评估评审效果',
        '想用仓库中已经修复的缺陷检验评审能否发现问题。',
        {
          claude:
            '用历史案例测试 `/code-review` 并调整 REVIEW.md，也可评估自定义审批分类器。需订阅登录并开放相应功能。',
        },
      ),
    ],
  },
  {
    title: '协作与自动化',
    icon: 'flow',
    commands: [
      cmd(
        'agents',
        '查看与管理 Agent',
        '多条任务并行时，想确认工作由谁处理。',
        {
          cli: '打开控制中心，浏览所连服务器上的会话并切换。当前会话内的子线程用 `/subagents`。',
          agy: '打开 Agent 管理面板，切换自定义 Agent 或监控后台子代理。',
          claude:
            '新版显示创建和管理子代理的提示，可让 Claude 操作或编辑 .claude/agents/。旧版可能打开管理界面。',
        },
      ),
      cmd(
        'subagents',
        '切换子代理线程',
        '主任务委派了调研，想直接查看子任务进展。',
        { cli: '列出当前会话的子代理线程，切换后可以查看或继续它的工作。' },
      ),
      cmd(
        'list-agents',
        '查找可通信的代理',
        '想向另一位协作者发消息，需要确认可用名字。',
        {
          claude:
            '启用跨会话通信时列出可联系的子代理、队友和其他会话。也可用 `/peers`。',
        },
      ),
      cmd('subtask', '委派后台子任务', '一边写实现，一边让子代理核实文档。', {
        claude:
          '后接任务描述。子代理继承完整对话并在后台执行，结果回到主会话。需要独立会话时用 `/fork`。',
      }),
      cmd('swarm', '启动协作小组', '需要多人分工、共享发现并交叉核验。', {
        agy: '后接任务，让具名执行者与验证者通过共享看板协作。`/swarm board` 全屏查看实时看板。',
      }),
      cmd('teamwork', '组织长期协作', '大型项目需要多名代理持续协调。', {
        agy: '付费计划可用。根据任务启动多智能体团队，适合跨阶段的协作。',
      }),
      cmd('tasks', '管理后台任务', '等待构建或并行工作时想看输出和完成情况。', {
        agy: '任务管理器展示后台 shell 执行日志，便于检查长时间运行的命令。',
        claude:
          '查看和管理本次会话的后台工作，也列出已结束的子代理。别名 `/bashes`。',
      }),
      cmd('ps', '查看后台终端', '不确定上一次启动的开发服务器是否还在运行。', {
        cli: '列出后台终端及其近期输出，便于定位卡住的命令。',
      }),
      cmd('stop', '停止后台工作', '准备释放资源，先核实要停止的对象。', {
        cli: '停止本次会话的所有后台终端，别名 `/clean`。会影响同时运行的其他终端任务。',
        claude:
          '停止当前连接或通过预览回复指定的后台会话，保留记录和工作树。仅断开连接用 `/exit`。',
      }),
      cmd('background', '转到后台', '任务还没跑完，需要腾出当前终端。', {
        claude:
          '把当前会话交给后台执行，可追加最后一条指令。用 `claude agents` 监控，也可输入别名 `/bg`。',
      }),
      cmd('detach', '断开终端连接', '退出界面后仍想让共享服务继续处理任务。', {
        agy: '断开与本机共享 CLI 服务器的连接，活动会话继续在后台运行。',
      }),
      cmd('daemon', '管理后台服务器', '需要查明 CLI 正连接哪个本地服务。', {
        cli: '查看连接状态并管理由 Codex 启动的本地后台服务器。',
      }),
      cmd(
        'schedule',
        '定时执行任务',
        '需要稍后检查一次构建，或每天定时生成报告。',
        {
          agy: '按时间和任务描述设置一次性计时器或周期性 cron 计划，到时唤醒 Agent。',
          claude:
            '通过对话创建、更新、列出或运行云端定时任务，也可查近期运行。别名 `/routines`。',
        },
      ),
      cmd(
        'loop',
        '周期执行提示词',
        '当前终端打开期间，每隔几分钟检查一次测试。',
        {
          claude:
            '`/loop 5m 检查测试进度` 会重复执行。省略间隔时自主决定节奏。别名 `/proactive`，长期云端任务用 `/schedule`。',
        },
      ),
      cmd(
        'remote-control',
        '开启远程控制',
        '离开电脑后，需要从另一台设备继续跟进。',
        {
          agy: '使用 on 或 off 切换当前终端会话的远程控制状态。',
          claude:
            '把本机会话连接到 claude.ai 供远程控制，需要订阅登录。别名 `/rc`。',
        },
      ),
      cmd('teleport', '接回云端会话', '在云端启动的任务需要在本机继续调试。', {
        claude: '将云会话拉回本地终端接续，也可使用 `/tp`。',
      }),
      cmd('app', '转到桌面应用', '想把终端里的工作带到图形界面继续。', {
        cli: '在 macOS 或 Windows 上用 ChatGPT 桌面应用接续当前会话。',
        claude:
          '是 `/desktop` 的别名，转到 Claude Code Desktop，需满足桌面端安装与登录条件。',
      }),
      cmd('desktop', '在桌面端接续', '需要从终端切到 Claude Code 桌面窗口。', {
        claude:
          '把当前会话交给受支持的 Claude Code Desktop 继续处理。也可使用 `/app`。',
      }),
      cmd(
        'workflows',
        '管理工作流',
        '多步骤流程运行较久，想检查执行到了哪一步。',
        { claude: '打开进度视图，可观察、暂停、恢复运行或保存工作流。' },
      ),
      cmd(
        'workflow-authoring',
        '查阅工作流开发说明',
        '准备手动修改已存的动态工作流脚本。',
        { claude: '载入脚本 API、恢复机制和示例，需启用动态工作流。' },
      ),
    ],
  },
  {
    title: '工具与扩展',
    icon: 'puzzle',
    commands: [
      cmd(
        'mcp',
        '检查 MCP 服务',
        'Agent 找不到某个外部工具，想确认是否已连接和授权。',
        {
          cli: '列出已配置的工具。`/mcp verbose` 展开诊断，`/mcp login 服务名` 发起认证。',
          app: '打开 MCP 状态界面，检查桌面端连接到了哪些服务。',
          agy: '打开 MCP 服务管理器，集中查看和管理服务。',
          claude:
            '管理服务连接与 OAuth 认证。`/mcp reconnect all` 重试连接，也能对指定服务使用 enable 或 disable。',
        },
      ),
      cmd('skills', '浏览技能', '不确定项目是否已经提供了某项专用能力。', {
        cli: '浏览并选择本地技能供任务使用。',
        agy: '查看本地和全局技能，`/skills reload` 从磁盘重新加载。',
        claude:
          '按名字、说明或来源过滤，按 t 依 token 数排序。部分技能可以更改可见性。',
      }),
      cmd('plugin', '管理插件', '安装或停用整组扩展功能。', {
        agy: '打开管理器，支持 install、uninstall、enable、disable、list，也可输入 `/plugins`。',
        claude: '管理插件和市场，修改后可用 `/reload-plugins` 尝试热加载。',
      }),
      cmd('plugins', '浏览可用插件', '想找能连接某个服务的工具包。', {
        cli: '浏览已安装与可发现的插件，检查工具、安装建议或管理可用性。',
        agy: '与 `/plugin` 相同，打开插件管理器或执行后续子命令。',
      }),
      cmd('apps', '添加应用连接器', '提问时要明确指定一个已经接入的应用。', {
        cli: '浏览连接器，将选中的应用以 $ 标记插入提示词。单数 `/app` 用于转到桌面端。',
      }),
      cmd(
        'hooks',
        '检查自动触发脚本',
        '操作文件后出现了意外的格式化或额外检查。',
        {
          cli: '查看生命周期钩子，确认新增或变更的脚本，也可停用非托管钩子。',
          agy: '查看已启用的前置检查与格式化后脚本。',
          claude: '查看钩子配置，定位哪些事件会运行脚本。',
        },
      ),
      cmd(
        'presets',
        '保存常用提示',
        '反复输入同一组评审要求，想下次直接调用。',
        { cli: '保存并运行常用提示词或斜杠命令，适合把固定工作流做成预设。' },
      ),
      cmd(
        'reload-plugins',
        '重载插件',
        '刚更新插件，希望在当前会话立即生效。',
        {
          claude:
            '重新加载活动插件并报告组件数量和错误。涉及 MCP 变化时可能跳过，--force 会强制应用并可能使提示缓存失效。',
        },
      ),
      cmd('reload-skills', '刷新技能目录', '新加的命令还没出现在菜单中。', {
        claude: '重新扫描技能和命令目录，报告可用数量和增减情况，无需重启。',
      }),
      cmd(
        'skill-doctor',
        '诊断技能开销',
        '上下文紧张，想找出占用高却很少使用的技能。',
        {
          claude:
            '查看每项技能的上下文成本和使用频率，帮助决定哪些技能需要关闭。',
        },
      ),
      cmd(
        'plugin-authoring',
        '开发插件',
        '需要给 Claude Code 编写自定义扩展。',
        {
          claude:
            '加载编写 mod 的参考资料，由可在 `/plugin` 中管理的内置插件提供。',
        },
      ),
      cmd(
        'agy-customizations',
        '自定义 Antigravity',
        '希望将团队约定做成可复用的配置。',
        {
          agy: '载入定制技能，可附上需求，让 Agent 帮忙配置规则、技能等扩展。',
        },
      ),
      cmd('browser', '委派浏览器任务', '需要复现网页问题或验证真实交互。', {
        agy: '在命令后描述操作和验收条件，交由浏览器子代理执行浏览、界面验证或调试。',
      }),
      cmd('chrome', '设置浏览器集成', '浏览器任务执行前先检查连接配置。', {
        claude:
          '配置 Claude in Chrome 集成。具体网页操作可交给 `/claude-in-chrome`。',
      }),
      cmd(
        'claude-in-chrome',
        '操作浏览器',
        '想在已打开的应用中走查表单或读取控制台。',
        { claude: '调用 Chrome 集成执行指定任务，需要启用相应浏览器能力。' },
      ),
      cmd(
        'install-github-app',
        '接入 GitHub 仓库',
        '希望在仓库事件中使用 Claude。',
        {
          claude:
            '为仓库安装 Claude GitHub App，可进一步配置 GitHub Actions。需要相应仓库权限。',
        },
      ),
      cmd('install-slack-app', '接入 Slack', '团队希望从 Slack 发起协作。', {
        claude: '在浏览器中打开 Slack 应用安装与 OAuth 授权流程。',
      }),
      cmd(
        'web-setup',
        '配置云端仓库连接',
        '首次从 CLI 准备云会话需要关联 GitHub。',
        {
          claude: '使用本机 gh CLI 的登录凭据连接 GitHub 账号，供云会话使用。',
        },
      ),
      cmd(
        'claude-api',
        '查阅 API 开发指引',
        '接入 Claude API，或准备迁移 SDK 和优化成本。',
        {
          claude:
            '根据项目语言载入 API 与 Managed Agents 资料。可用 `/claude-api migrate`、`/claude-api cost-optimize` 聚焦具体任务。',
        },
      ),
    ],
  },
  {
    title: '调研与创作',
    icon: 'pen',
    commands: [
      cmd('artifact', '审阅产物', '需要集中查看 Agent 生成的计划或其他产物。', {
        agy: '打开 Artifact Review 面板，检查当前任务交付的内容。',
      }),
      cmd('artifacts', '查找已有产物', '想把已有成果附到新会话或分享给同伴。', {
        claude:
          '列出自己或他人共享的产物，可附加、在浏览器打开或复制链接。需支持 Artifacts。',
      }),
      cmd(
        'artifact-capabilities',
        '查询产物能力',
        '发布交互内容前，确认能否调用连接器或提供下载。',
        {
          claude:
            '载入已发布产物的运行能力参考，包含当前账号可用的能力。仅部分会话提供。',
        },
      ),
      cmd(
        'artifact-diagramming',
        '绘制说明图',
        '产物里的流程图在深色模式下不易辨认。',
        {
          claude:
            '载入图示设计与内联 SVG 的指导，包括信息取舍和明暗主题可读性。',
        },
      ),
      cmd('deep-research', '多来源调研', '选型前需要一份可以回溯出处的分析。', {
        claude:
          '内置工作流并行搜索网页，读取并交叉核对来源，最后生成带引用的报告。',
      }),
      cmd(
        'big-bets',
        '探索高价值方向',
        '希望从业务角度寻找节约成本或增加收益的机会。',
        {
          claude: '发起云会话，可指定领域或想法作为研究方向。该入口分批开放。',
        },
      ),
      cmd('dataviz', '设计数据图表', '想把原始数据变成读者容易比较的图形。', {
        claude: '按需求载入可视化设计指导，辅助选择图表和数据表达方式。',
      }),
      cmd('design', '设计界面原型', '想在实现前比较多个页面方案或用户流程。', {
        claude:
          '根据描述生成画板，发布为 Claude Design 产物，可在桌面浏览器继续编辑。',
      }),
      cmd(
        'design-sync',
        '发布设计系统',
        '设计稿需要复用仓库里真实的 React 组件。',
        {
          claude:
            '把仓库的 React 设计系统发布为 claude.ai 产物，可附名称。需具备产物发布能力。',
        },
      ),
      cmd('slides', '制作演示文稿', '将技术调研整理成团队分享。', {
        claude: '内置技能根据简报生成演示文稿，可在请求中写明听众和页数。',
      }),
      cmd('motion', '制作动画', '希望用动态演示来说明交互流程。', {
        claude: '向内置创作技能描述场景和时序，生成动画作品。',
      }),
      cmd('whiteboard', '创建白板', '需求讨论中需要用一块画布梳理模块关系。', {
        claude: '根据主题生成白板，适合并列展示想法、草图和结构。',
      }),
      cmd(
        'team-onboarding',
        '生成团队上手指南',
        '新同事需要了解团队常用工具和工作方式。',
        {
          claude:
            '面向符合条件的团队订阅，分析近 30 天会话、命令与 MCP 使用情况生成 Markdown 指南。分享前检查内容。',
        },
      ),
    ],
  },
  {
    title: '权限与账号',
    icon: 'shield',
    commands: [
      cmd(
        'permissions',
        '调整工具权限',
        '需要限制写入范围，或检查为何每次操作都在请求确认。',
        {
          cli: '切换权限配置，决定哪些操作可以自动执行。也可以通过配置 ID 选择当前会话的策略。',
          agy: '进入工具权限管理面板，检查和调整工具授权。',
          claude:
            '按范围管理 allow、ask、deny 规则与工作目录，并能查看近期自动模式拒绝记录。别名 `/allowed-tools`。',
        },
      ),
      cmd('approve', '批准一次重试', '自动审核刚刚拒绝了一个你已核实的操作。', {
        cli: '显示最近被拒的操作，确认后在当前策略下重试一次。不会授予长期权限。',
        app: '自动审核启用时，为最近的一次拒绝操作批准单次重试。',
      }),
      cmd('sandbox', '切换沙箱', '希望约束 shell 命令对文件和网络的访问。', {
        claude: '在受支持平台上开启、关闭或配置沙箱，具体能力取决于运行环境。',
      }),
      cmd(
        'setup-default-sandbox',
        '初始化 Windows 沙箱',
        'Windows 上收到沙箱处于降级状态的提示。',
        {
          cli: '按提示设置权限更完整的 Windows Agent 沙箱。仅适用于 Windows。',
        },
      ),
      cmd(
        'auto-mode-setup',
        '配置自动审批环境',
        '想让自动模式了解哪些系统属于自己的环境。',
        {
          claude:
            '起草 autoMode.environment 条目，供你检查自动审批使用的环境描述。',
        },
      ),
      cmd(
        'claude-approvals',
        '编写审批策略',
        '需要理解或调整团队的工具审批规则。',
        {
          claude:
            '载入技能，解释或编辑 Claude Approvals 的策略文件与分类器。仅在功能开放时提供。',
        },
      ),
      cmd(
        'fewer-permission-prompts',
        '减少重复授权',
        '同一批只读操作频繁要求手动确认。',
        {
          claude:
            '分析记录中常见的只读 Bash 与 MCP 调用，将优先允许的规则写入项目 .claude/settings.json。注意核查授权范围。',
        },
      ),
      cmd('credentials', '管理云端凭据', '远程 Agent 需要轮换服务密钥。', {
        agy: 'Remote Agents 会话中可通过遮蔽输入添加或轮换密钥。list 查看列表，delete 加凭据 ID 删除。别名 `/creds`。',
      }),
      cmd('daybreak', '切换 Daybreak', '在已获授权的项目中使用对应访问能力。', {
        cli: '仅对符合条件的 OpenAI 账号和模型开放，切换当前对话并保存为后续默认值。',
      }),
      cmd('access', '查看账号资格', '想确认账号是否已加入某个验证项目。', {
        claude: '打开只读列表，显示当前账号已加入的验证计划。',
      }),
      cmd('login', '登录账号', '首次使用或退出后需要重新认证。', {
        claude:
          '启动 Anthropic 账号登录流程，完成后可用 `/status` 确认身份和连接。',
      }),
      cmd('logout', '退出账号', '共用电脑上结束使用，或准备切换账号。', {
        cli: '退出 Codex 登录并清除本机凭据。',
        agy: '断开用户资料连接并清除认证令牌。',
        claude: '退出当前 Anthropic 账号，之后可用 `/login` 登录其他账号。',
      }),
      cmd('privacy-settings', '管理隐私偏好', '检查账号的数据使用选项。', {
        claude:
          '符合条件的 Pro、Max 和 Ultra 用户可查看或更新设置，或前往 claude.ai 管理。',
      }),
      cmd(
        'setup-bedrock',
        '配置 Amazon Bedrock',
        '团队通过 AWS 提供模型，需要切换认证与区域。',
        {
          claude:
            '向导配置认证、区域和模型绑定。未设置 CLAUDE_CODE_USE_BEDROCK=1 时菜单可能隐藏该命令。',
        },
      ),
      cmd(
        'setup-vertex',
        '配置 Google Cloud',
        '需要使用指定 Google Cloud 项目和区域。',
        {
          claude:
            '通过向导配置认证、项目、区域和模型绑定。菜单可见性与 CLAUDE_CODE_USE_VERTEX 设置有关。',
        },
      ),
      cmd('tags', '标记用量归属', '团队需要按部门或成本中心统计会话用量。', {
        claude:
          '符合条件的企业账号可选最多五个管理员定义的标签。用 `/tags clear` 清空。',
      }),
      cmd('upgrade', '查看套餐升级', '想比较更高套餐的用量选项。', {
        claude: '打开升级页面，无法启动浏览器时可按终端提供的链接访问。',
      }),
      cmd('passes', '分享体验资格', '想让同事先试用 Claude Code。', {
        claude: '有资格的账号可以分享一周体验，未获资格时命令不可见。',
      }),
    ],
  },
  {
    title: '终端与偏好',
    icon: 'tune',
    commands: [
      cmd('config', '修改偏好设置', '希望调整通知、按键或交互习惯。', {
        cli: '打开可搜索的终端偏好面板，按斜杠搜索，修改后自动保存。',
        agy: '打开交互式设置编辑器，别名 `/settings`。',
        claude:
          '打开设置或直接传入键值，例如 `/config theme=dark`。`/config --help` 列出支持的键，别名 `/settings`。',
      }),
      cmd(
        'update-config',
        '按需求修改配置',
        '知道想要的效果，却不确定配置键名和文件位置。',
        {
          claude:
            '用自然语言描述要求，由内置技能帮助编辑 Claude Code 的设置文件。',
        },
      ),
      cmd('experimental', '管理实验功能', '尝试尚未默认开启的新功能。', {
        cli: '在列表里切换实验选项，保存后按提示重启才会应用部分设置。',
      }),
      cmd('theme', '调整配色', '深浅背景变化后代码高亮难以辨认。', {
        cli: '预览并保存语法高亮主题，设置写入 tui.theme。',
        agy: '选择或指定配色方案，还支持 import、new、delete 管理自定义主题。',
        claude: '切换界面主题。auto 可跟随终端的明暗背景。',
      }),
      cmd(
        'statusline',
        '定制底部状态栏',
        '希望始终看到模型、分支或剩余上下文。',
        {
          cli: '选择并排序底栏字段。`/statusline model project-name` 只改本次会话的显示。',
          agy: '打开状态栏自定义面板，选择终端底部要展示的信息。',
          claude: '描述期望的状态行样式，让 Claude 帮忙设置生成状态行的命令。',
        },
      ),
      cmd('title', '控制终端标题', '同时开着多个标签页，希望快速识别任务。', {
        cli: '自选并排序项目、状态、线程等标题字段，可用 `/title --clear` 临时清空。',
        agy: '用 `/title on` 或 `/title off` 控制是否更新窗口标题。',
      }),
      cmd('keybindings', '编辑快捷键', '内置按键与终端或输入法冲突。', {
        agy: '打开交互式快捷键编辑器，直接修改绑定。',
        claude: '打开快捷键配置文件，按使用场景编辑映射。',
      }),
      cmd(
        'keymap',
        '重设终端按键',
        '需要让 Codex 的常用操作匹配自己的快捷键。',
        { cli: '查看并调整 TUI 快捷键，自定义绑定保存到 config.toml。' },
      ),
      cmd(
        'vim',
        '切换 Vim 编辑',
        '想在输入区使用普通模式和插入模式编辑长提示。',
        {
          cli: '切换输入框的 Vim 键位。Claude Code 已移除此命令，改用 `/config` 中的 Editor mode。',
        },
      ),
      cmd('tui', '切换终端界面', '在全屏浏览对话和使用原生终端滚动之间切换。', {
        cli: '选择终端滚动或全屏对话模式，下次启动生效。',
        claude:
          '单独输入显示当前渲染模式。指定 classic 或 fullscreen 会重新启动并切换。',
      }),
      cmd(
        'raw',
        '切换原始滚动输出',
        '需要从终端中选取大段输出并减少格式干扰。',
        { cli: '切换简化格式的滚动记录视图，便于原生选择和复制。' },
      ),
      cmd(
        'terminal-setup',
        '适配终端快捷操作',
        'Shift + Enter 无法换行，或 iTerm2 中复制失败。',
        {
          claude:
            '按终端类型配置换行快捷键、关闭 Apple Terminal 提示音，或为 iTerm2 开启剪贴板访问。',
        },
      ),
      cmd('color', '修改提示栏颜色', '用颜色区分并行运行的多个会话。', {
        claude:
          '`/color cyan` 选定提示栏颜色，`/color default` 恢复默认。无参数时随机选择。',
      }),
      cmd('focus', '切换专注视图', '大量工具输出让关键结论很难找。', {
        claude:
          '切换精简视图，保留近期提示、工具调用概览和回答，减少过程内容。',
      }),
      cmd('scroll-speed', '调节滚动速度', '全屏终端下滚轮一次翻过太多内容。', {
        claude: '调整全屏界面的鼠标滚轮滚动速度。',
      }),
      cmd('voice', '语音对话或听写', '不方便打字时用语音描述需求。', {
        cli: '支持语音的版本中开启或结束对话，mute 切换静音，stop 结束，settings 选声音。',
        agy: '`/voice live` 开实时对话，`/voice dictate` 听写提示词。`/record` 始终进入听写。',
        claude:
          '使用 Claude.ai 账号开启语音听写，可选 hold 按住说话、tap 点按或 off 关闭。',
      }),
      cmd('pet', '显示或隐藏宠物', '想为工作界面添加桌面伙伴。', {
        cli: '打开终端宠物选择器，别名 `/pets`，用 `/pets off` 隐藏。',
        app: '唤醒或收起桌面宠物。',
      }),
      cmd('buddy', '选择节日宠物', '活动期间在输入区旁显示宠物。', {
        claude:
          '限时入口，UTC 12 月 15 日至 1 月 3 日开放。需符合条件的订阅和全屏终端。',
      }),
      cmd('radio', '打开背景电台', '工作时希望在浏览器里打开电台。', {
        claude: '打开 Claude FM，无法启动浏览器时打印播放地址。',
      }),
      cmd('stickers', '查询贴纸', '想确认当前还有没有 Claude Code 贴纸。', {
        claude: '查询贴纸是否可用，以返回的活动信息为准。',
      }),
    ],
  },
  {
    title: '帮助与诊断',
    icon: 'help',
    commands: [
      cmd('help', '查看内置帮助', '装了新版本，想确认当前可用的命令。', {
        agy: '显示帮助面板，列出命令和键盘快捷键。',
        claude: '显示帮助与当前可用命令。账号、版本和已安装技能都会影响列表。',
      }),
      cmd(
        'antigravity-guide',
        '查询官方使用指南',
        '遇到不熟悉的 Antigravity 设置。',
        { agy: '附上问题，从官方文档查找使用或配置说明。' },
      ),
      cmd('changelog', '查看更新记录', '升级后发现熟悉的命令改名或消失。', {
        agy: '在交互式版本说明中浏览变更。',
        claude: '按版本浏览和搜索发行说明。别名 `/release-notes`。',
      }),
      cmd('feedback', '提交反馈', '需要报告产品行为或提供诊断材料。', {
        cli: '可提交反馈或把诊断信息保存成 ZIP，分享前检查内容。',
        app: '打开反馈对话框，可选择附带日志。',
        agy: '打开反馈提交面板，填写遇到的问题。',
        claude: '打开与 `/bug` 相同的反馈窗口，提交前可选择包含多少会话记录。',
      }),
      cmd('bug', '报告问题', '要把一段可复现的异常提交给支持团队。', {
        claude:
          '可带说明并选择共享的历史范围。第三方提供商环境可能仅生成本地归档。别名 `/share`。',
      }),
      cmd(
        'debug-config',
        '排查配置覆盖',
        '明明改了 config.toml，实际策略却没有变化。',
        {
          cli: '按优先级打印配置层、启用状态和策略来源，便于排查审批、沙箱与网络配置。',
        },
      ),
      cmd('debug', '开启调试日志', '想重现并分析当前会话的异常。', {
        claude:
          '启用日志，并根据附加的问题描述分析当前会话。中途开启只会捕捉之后的事件。',
      }),
      cmd(
        'doctor',
        '诊断安装与设置',
        '扩展加载失败，或项目指令看起来没有生效。',
        {
          claude:
            '检查安装、设置、扩展与 CLAUDE.md，提出修复建议并等待确认。`/doctor prompt-audit` 审查指令，别名 `/checkup`。',
        },
      ),
      cmd('heapdump', '分析内存占用', '长会话的 CLI 进程内存异常增长。', {
        claude:
          '写出 JavaScript 堆快照和内存分类报告。快照可能含凭据和对话，反馈时只附诊断 JSON。',
      }),
      cmd(
        'restart',
        '重启并恢复会话',
        '终端提示新版本已安装，想在当前任务中生效。',
        {
          claude:
            '重启后恢复对话。适用于符合条件的 macOS 或 Linux 原生安装与订阅。别名 `/update`。',
        },
      ),
      cmd('powerup', '学习交互技巧', '想快速熟悉 Claude Code 的常用功能。', {
        claude: '打开带交互演示的短教程，可边看边试。',
      }),
      cmd('mobile', '获取移动端应用', '准备在手机上使用 Claude。', {
        claude:
          '显示移动客户端下载二维码。可用 `/ios` 或 `/android`，远程连接本机会话另用 `/remote-control`。',
      }),
    ],
  },
];

export const directorySummary = `${agents.length} 个 Agent · ${groups.reduce((n, g) => n + g.commands.length, 0)} 条命令 · ${groups.length} 个分类`;

// Exact slash searches resolve to the owning command, not cross-references in other descriptions.
export const aliases: Record<string, Partial<Record<Agent, string[]>>> = {
  usage: { agy: ['quota'], claude: ['cost', 'stats'] },
  clear: { claude: ['reset'] },
  resume: { agy: ['switch', 'conversation'], claude: ['continue'] },
  rewind: { agy: ['undo'], claude: ['checkpoint', 'undo'] },
  exit: { cli: ['quit'], agy: ['quit'], claude: ['quit'] },
  pwd: { cli: ['cwd'] },
  'code-review': { claude: ['ship:review'] },
  steward: { claude: ['ship:steward'] },
  'list-agents': { claude: ['peers'] },
  tasks: { claude: ['bashes'] },
  stop: { cli: ['clean'] },
  background: { claude: ['bg'] },
  schedule: { claude: ['routines'] },
  loop: { claude: ['proactive'] },
  'remote-control': { claude: ['rc'] },
  teleport: { claude: ['tp'] },
  permissions: { claude: ['allowed-tools'] },
  credentials: { agy: ['creds'] },
  config: { agy: ['settings'], claude: ['settings'] },
  voice: { agy: ['record'] },
  pet: { cli: ['pets'] },
  changelog: { claude: ['release-notes'] },
  bug: { claude: ['share'] },
  doctor: { claude: ['checkup'] },
  restart: { claude: ['update'] },
  mobile: { claude: ['ios', 'android'] },
};

export function filterGroups(
  query: string,
  agent: Agent | '',
  shared: boolean,
) {
  const term = query.trim().toLowerCase();
  const key = term.startsWith('/') ? term.slice(1).split(/\s+/)[0]! : term;
  const results = groups.map((group) => ({
    ...group,
    commands: group.commands.filter((c) => {
      if (agent && !c.details[agent]) return false;
      if (shared && Object.keys(c.details).length < 2) return false;
      if (!key) return true;
      const otherNames = aliases[c.name];
      const names = [
        c.name,
        ...(agent
          ? (otherNames?.[agent] ?? [])
          : Object.values(otherNames ?? {}).flat()),
      ];
      if (term.startsWith('/'))
        return names.some((name) => name.startsWith(key));
      const descriptions = agent
        ? [c.details[agent]]
        : Object.values(c.details);
      return [...names, c.title, c.scenario, ...descriptions].some((value) =>
        value?.toLowerCase().includes(term),
      );
    }),
  }));
  const first = results.find((group) =>
    group.commands.some((c) => c.name === key),
  );
  if (first) {
    first.commands.sort(
      (a, b) => Number(b.name === key) - Number(a.name === key),
    );
    results.splice(results.indexOf(first), 1);
    results.unshift(first);
  }
  return results;
}
