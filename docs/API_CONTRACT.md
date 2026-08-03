# API接口契约

前端统一通过CloudBase Web SDK调用名为`api`的云函数，事件格式为`{ method, path, body?, query? }`。返回固定为：

```ts
{ code: string; message: string; data: unknown; requestId: string }
```

`requestId`用于在CloudBase日志中追踪请求。错误码至少包括`VALIDATION_ERROR`、`UNAUTHENTICATED`、`FORBIDDEN`、`NOT_FOUND`、`RATE_LIMITED`、`DUPLICATE_REACTION`、`TREND_NOT_REVIEWED`和`INTERNAL_ERROR`。

## 公开与身份接口

| 方法与路径 | 登录 | 输入 | 输出/行为 |
|---|---|---|---|
| `GET /api/health` | 否 | 无 | 环境、AI配置状态，不返回密钥 |
| `POST /api/users/ensure` | 是 | 无 | 首次登录创建默认`youth`用户 |
| `GET /api/users/me` | 是 | 无 | 当前站内用户与服务端角色 |
| `GET /api/stories` | 否 | 无 | 已发布故事列表 |
| `GET /api/stories/:idOrSlug` | 否 | 无 | 已发布故事详情 |
| `POST /api/guide/answer` | 否 | `{question}` | 已复核知识回答、来源、复核状态与降级标识 |
| `GET /api/submissions` | 否 | 无 | 只返回`approved`作品 |
| `GET /api/submissions/:id` | 视内容 | 无 | 已公开作品；作者和管理员可读非公开作品 |

## 投稿与反馈接口

| 方法与路径 | 角色 | 关键约束 |
|---|---|---|
| `POST /api/uploads/prepare` | 青年/管理员 | 1—3张；JPG/PNG/WebP/AVIF；单张≤8MB；返回当前UID私有路径 |
| `POST /api/submissions/polish` | 青年/管理员 | 只返回建议稿和固定标签，不保存、不发布 |
| `POST /api/submissions` | 青年/管理员 | CloudBase文件ID必须包含`private/submissions/{uid}/`；必须确认授权；状态固定为`pending` |
| `GET /api/submissions/mine` | 已登录 | 只返回当前用户投稿 |
| `POST /api/submissions/:id/reactions` | 已登录 | 作品必须已审核；同用户、作品、反馈类型只能一次 |
| `POST /api/inheritor/submissions/:id/feedback` | 传承人/管理员 | 管理员代录时固定显示“由管理员根据线下交流录入” |

投稿请求示例：

```json
{
  "title": "芦苇灯影",
  "category": "daily_item",
  "description": "创意说明",
  "imageKeys": ["private/submissions/USER_ID/UUID.webp"],
  "colors": ["原色"],
  "styles": ["自然质朴"],
  "scenes": ["家居生活"],
  "authorizationConfirmed": true
}
```

## 管理与趋势接口

| 方法与路径 | 角色 | 行为 |
|---|---|---|
| `POST /api/admin/submissions/:id/moderate` | 管理员 | 审核、驳回、下架或恢复，保存说明并写审计日志 |
| `GET /api/trends` | 传承人/管理员 | 返回已审核投稿和结构化反馈的匿名聚合 |
| `POST /api/admin/trends/generate` | 管理员 | 只把匿名聚合交给DeepSeek，生成`generated`草稿 |
| `POST /api/admin/trends/:id/review` | 管理员 | 标记人工审核并记录审核人 |
| `POST /api/admin/trends/:id/publish` | 管理员 | 仅允许从`reviewed`变为`published` |

公共枚举以`shared/contracts.ts`为唯一来源。修改字段时必须先更新该文件与本契约，再通知A、B。

公开或有权读取投稿时，云函数把内部`imageKeys`替换为有效期5分钟的`imageUrls`。下架后不再签发新链接，已签发链接最多继续有效5分钟。
