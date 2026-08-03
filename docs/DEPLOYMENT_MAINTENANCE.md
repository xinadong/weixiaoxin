# CloudBase部署、备份与维护

## 三套环境

分别创建开发、预览、正式环境，禁止共用数据库和存储。每套环境记录环境ID、地域、负责人、静态托管地址、函数版本和最近备份时间；真实值只保存在团队密码管理工具或CloudBase控制台，不写入Git。

## 首次配置

1. 在CloudBase控制台创建传统文档数据库环境，地域统一为`ap-shanghai`。
2. 开启邮箱OTP登录，配置发件邮箱、应用名和回调地址；安全来源加入本地地址、预览域名和正式域名。
3. 生成浏览器可用的Publishable Key，填入本地`.env.local`或托管构建变量；它不是DeepSeek密钥。
4. 创建架构文档列出的8个集合和索引。各集合客户端数据库规则统一使用`cloudbase/database-deny-client.rules.json`，所有数据库访问经过云函数。
5. 云存储应用`cloudbase/storage.rules.json`：`public/`可公开读取，`private/`只允许创建者读取和写入；管理员通过服务端SDK访问。
6. 云函数环境变量配置`APP_ENV`、`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`和`DEEPSEEK_MODEL`。不得使用`VITE_`前缀。
7. 执行`npm.cmd run build`，部署`cloudfunctions/api`和`dist`。云函数使用支持Node运行时的`@cloudbase/js-sdk` v3，不引入已停止维护的旧Node SDK。发布后重新读取函数环境变量名、存储规则和数据库规则，不能只看部署命令退出码。

## 发布检查

- `/api/health`显示正确环境，且不会返回任何密钥。
- 使用游客、青年、传承人、管理员四个测试账号走完权限矩阵。
- 待审图片的下载地址对另一青年账号和访客返回拒绝。
- CloudBase日志出现`request_metric`；AI调用出现`ai_usage`但不出现问题正文、邮箱或API Key。
- DeepSeek密钥临时移除后，问答回退知识卡、润色返回原稿、趋势返回保守草稿。
- HTTPS、CORS/安全来源、SPA回退到`index.html`均正常。

## 备份与回滚

每次正式发布前：导出数据库集合、保存对象存储清单、导出函数环境变量“名称列表”（不导出密钥值）、记录当前静态文件版本和云函数版本。备份目录按`YYYYMMDD-HHmm-release`命名并限制管理员访问。

回滚顺序：停止新投稿入口 → 将云函数流量切回上一稳定版本 → 恢复上一版静态文件 → 若存在不兼容数据变更再导入备份 → 以四类账号复测 → 记录回滚原因和影响。禁止在没有数据库备份时执行破坏性迁移。

## 监控与告警

- CloudBase函数日志按`request_metric`统计路径、错误码、时长；按`request_error`告警。
- DeepSeek按`ai_usage`统计模型和token数量，再结合供应商账单核对费用。
- 对5分钟内错误率、12秒超时次数、429次数和存储用量设置控制台告警。
- 内存限流用于单实例快速保护；正式环境还应在CloudBase网关配置全局频率限制，避免多实例绕过。
