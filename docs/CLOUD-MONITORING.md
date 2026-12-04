# 备份完成告警

`.github/workflows/monitor.yml` 在默认分支的 `backup`（公开快照）或 `private backup`（私有备份）任务完成后运行。没有额外的 GitHub 定时巡检；保留手动运行入口。两个正式备份各自原有的每日定时任务不变。

- 仅从 GitHub Actions 核查两项备份是否启用、最近的成功记录是否在 36 小时内，以及相应关键步骤是否确实成功。定时备份证据不能由手动备份替代。
- 不访问 Neon、Backblaze、Restic 归档或网站；成功表示 GitHub 运行证据通过，不证明文件可恢复或网站可用。网站检查由单独的 [uptime Worker](OPERATIONS.md) 负责。
- 仅将固定成功或失败状态发给 Healthchecks。专用地址保存在 Actions Secret `HEALTHCHECKS_PING_URL`，与网站监控地址分开；不要打印或提交。
- Healthchecks 的 **fhfs cloud monitor** 使用 Simple schedule：Period **24 hours**，Grace Time **12 hours**。在移除额外定时触发前先保存并核对该设置，不改网站监控的检查项或通知接收人。
- 明确的审计失败会发送失败信号，不等宽限期结束。没有任何心跳时，在最后一次正常信号约 36 小时后告警，可能是备份没启动、监控没被触发或信号没送到。应先对照两个备份及 cloud monitor 的 Actions 运行记录，不能直接判定网站宕机或备份损坏。

切换后核对一次由正式备份自然触发的 `workflow_run` 和 Healthchecks 收到的真实成功信号。不要为了让状态变绿而补发虚假成功信号，也不要用正式环境执行恢复演练。
