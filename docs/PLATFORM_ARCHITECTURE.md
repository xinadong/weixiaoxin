# 平台架构与第1—2天冻结成果

## 首版范围

核心闭环固定为：公开浏览数字人和云展馆 → 登录 → 提交私有创意 → 管理员人工审核 → 灵感广场公开 → 结构化反馈 → 传承人反馈与转化状态 → 匿名趋势聚合。首版不提供自由评论、私信、用户互相回复或AI自动发布。

## 信息架构与用户流程

```mermaid
flowchart LR
  Guest["游客"] --> Home["首页与问苇小芯"]
  Guest --> Exhibit["云展馆"]
  Guest --> Square["审核通过的灵感广场"]
  Home --> Login["邮箱OTP登录"]
  Login --> Submit["私有图片与投稿"]
  Submit --> Moderate["管理员人工审核"]
  Moderate -->|通过| Square
  Moderate -->|驳回| Mine["我的投稿状态"]
  Square --> Reaction["三类结构化反馈"]
  Square --> Feedback["传承人反馈与转化状态"]
  Reaction --> Aggregate["匿名趋势聚合"]
  Feedback --> Aggregate
  Aggregate --> AiDraft["AI趋势草稿"]
  AiDraft --> HumanReview["管理员审核"]
  HumanReview --> Published["趋势简报发布"]
```

服务端数据流固定为：Web SDK携带CloudBase会话调用`api`云函数；云函数从运行时读取可信UID，再从`users`集合读取角色；所有数据库操作、AI密钥和审核操作都留在服务端。客户端传入的`auth.role`永不作为授权依据。

## 权限矩阵

| 能力 | 游客 | 青年 | 传承人 | 管理员 |
|---|---:|---:|---:|---:|
| 公开故事、作品 | 读 | 读 | 读 | 读 |
| 自己的待审投稿 | 否 | 读写 | 否 | 读 |
| 结构化反馈 | 否 | 创建 | 创建 | 创建 |
| 传承人反馈与转化状态 | 否 | 否 | 创建/更新 | 创建/代录/更新 |
| 投稿审核、下架、恢复 | 否 | 否 | 否 | 是 |
| 趋势聚合查看 | 否 | 否 | 是 | 是 |
| 趋势生成、审核、发布 | 否 | 否 | 否 | 是 |

## 数据集合

| 集合 | 主键与关键字段 | 约束与索引建议 |
|---|---|---|
| `users` | `_id=CloudBase uid`、`role`、可选人口属性 | `role`；默认角色必须为`youth` |
| `stories` | `slug`、`chapter`、`sources`、`reviewStatus`、`published` | `slug`唯一；`published+chapter` |
| `knowledge_cards` | `facts`、`keywords`、`sources`、`reviewer`、`reviewStatus` | `reviewStatus`；只有`verified`参与AI问答 |
| `submissions` | `ownerId`、`imageKeys`、`status`、`transformationStatus` | `ownerId+createdAt`、`status+createdAt` |
| `reactions` | `_id=userId_submissionId_type` | 复合ID保证物理去重；按`submissionId`统计 |
| `inheritor_feedback` | `submissionId`、`actorId`、`collectedOffline` | `submissionId+createdAt` |
| `trend_snapshots` | `aggregate`、`summary`、`status`、审核人 | `status+createdAt` |
| `audit_logs` | `actorId`、`action`、资源、`requestId`、时间 | `actorId+createdAt`、`resourceId+createdAt`；禁止客户端读写 |

## 固定状态机

- 投稿：创建即`pending`；管理员可设为`approved`、`rejected`、`offline`，恢复时回到`pending`或`approved`。
- 转化：`none` → `followed`/`revise_requested` → `prototyping` → `transformed`。系统允许回退，但每次变更写审计记录。
- 趋势：`generated` → `reviewed` → `published`；服务端拒绝跳过审核直接发布。
