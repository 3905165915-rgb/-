# 2026-10-26 演示身份入口

本文记录当时的演示版本。当前源码统一使用账号密码登录，接口见 [登录约定](../docs/API.md#password-login)。

## 使用
POST /api/v1/auth/demo-login
请求：{"role": "caregiver"}；其他支持 supervisor / admin / family。
返回沿用登录响应 access_token、token_type、user_id、role、display_name。
护士入口复用 supervisor 权限，不代表新增护士专业资质或临床操作权限。

## 开启与权限
仅 APP_ENV 为 demo、development 或 test 时开放，其他环境返回 404。
用户还必须 active=true 且 demo_login_enabled=true，默认 false。无匹配账号返回404。
返回正常JWT，后续操作仍遵守对应角色、工作范围和家属可见范围校验。
账号密码登录保留。本次不重置老人数据、不修改密码、不引入数据库。

## 服务器启用
只为已核实的四个演示账号启用标记，修改 JSON 时必须使用 hulaozhijiao 服务身份，保证原子写入后的文件所有权正确。启用前备份，不给其他账号默认开启。

## 验收
全量后端曾完成 634 passed / 16 skipped；补强显式禁用与停用账号边界后，4项角色登录专项测试通过。弃用告警来自 Starlette/httpx 适配，不影响本次结果。
生产上线后还需验证4角色真实登录、带凭证查老人，以及家属范围限制。

## 部署结果
2026-10-26 后端运行版本7d2f0b6已部署。4个演示账号通过服务身份显式开启；store.json 所有者仍为 hulaozhijiao、权限600。
本机回环与公网各4组真实登录均通过；职员携带令牌可查授权老人，家属查询内部老人列表返回403。公网浏览器在桌面与手机共8组身份登录、退出与切换通过。
后端保持单服务与JSON文件存储；原账号密码、老人资料和业务记录保留。旧版本及数据已在服务器备份。
