# 苇小芯平台基础工程

这是“苇小芯”盘锦苇艺数字传播与青年共创网页平台的组长交付工程，包含Vue 3前端骨架、CloudBase单云函数API、公共类型、安全与权限逻辑、DeepSeek降级、模拟数据和自动化测试。

## 本地启动

```powershell
npm.cmd install --cache .npm-cache
Copy-Item .env.example .env.local
npm.cmd run dev
```

`.env.example`默认启用模拟API，因此没有CloudBase账号或DeepSeek密钥也能启动首页、展馆数据和问答降级。真实密钥只能配置在CloudBase云函数环境变量中。

常用校验：

```powershell
npm.cmd run seed:check
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
```

## 工程边界

- 组长所有：`shared/`、`server/`、`cloudbase/`、`cloudfunctions/`、`src/services/`和部署文档。
- 成员A所有：首页数字人、展馆、视觉组件与响应式完善。
- 成员B所有：投稿、广场、管理端、传承人端和正式内容。
- `content/mock/`只用于并行开发。故事和知识卡默认`unverified`，未完成来源复核不得转为正式内容。

详细接口、数据库和发布步骤见`docs/`目录。
