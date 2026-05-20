/**
 * preload.js — Electron 预加载脚本
 *
 * 【什么是预加载脚本？】
 * 在渲染进程（网页）加载之前运行，有权限访问 Node.js API。
 * 它是主进程（main.js）和渲染进程（index.html + timer.js）之间的"安全桥梁"。
 *
 * 【为什么需要它？】
 * Electron 的安全最佳实践要求：
 *   1. contextIsolation: true   → 渲染进程的 JS 环境与 Node.js 环境隔离
 *   2. nodeIntegration: false   → 渲染进程无法直接使用 require('electron')
 * 这意味着 timer.js 无法直接调用 ipcRenderer 或访问系统通知。
 * preload.js 的职责就是：有选择地、安全地把主进程的能力"搬运"给渲染进程。
 *
 * 【通信流程】
 *   渲染进程 (timer.js)
 *       │ 调用 window.pomodoro.xxx()
 *       ▼
 *   预加载脚本 (preload.js)  ← 你现在看的这个文件
 *       │ 通过 ipcRenderer.invoke() 发送 IPC 消息
 *       ▼
 *   主进程 (main.js)
 *       │ 通过 ipcMain.handle() 接收并处理
 *       ▼
 *   系统层（通知 / 托盘 / 窗口）
 */

// contextBridge: 在隔离的渲染进程上下文中安全地暴露 API
// ipcRenderer:  渲染进程侧的 IPC 通信模块（只能在 preload 中使用）
const { contextBridge, ipcRenderer } = require('electron');

/**
 * contextBridge.exposeInMainWorld(apiKey, apiObject)
 *
 * 将 apiObject 的方法挂载到渲染进程的 window[apiKey] 上。
 * 此处 apiKey = 'pomodoro'，所以渲染进程可以调用 window.pomodoro.xxx()
 *
 * 注意：暴露的不是"值"，而是"函数包装"——
 * 每个方法内部通过 ipcRenderer.invoke() 向主进程发送异步请求。
 * 这样做的好处：
 *   - 类型安全：只暴露函数签名，渲染进程无法拿到 ipcRenderer 对象本身
 *   - 权限控制：主进程可以拒绝不合法的请求
 *   - 异步通信：invoke 返回 Promise，渲染进程可以 await
 */
contextBridge.exposeInMainWorld('pomodoro', {

  /**
   * 发送系统通知
   *
   * @param {string} title - 通知标题（如 "时间到！"）
   * @param {string} body  - 通知正文（如 "专注结束，休息一下吧 ☕"）
   *
   * 调用链：
   *   timer.js → preload.js → ipcRenderer.invoke('send-notification', ...)
   *   → main.js ipcMain.handle('send-notification') → new Notification()
   */
  sendNotification: (title, body) =>
    ipcRenderer.invoke('send-notification', title, body),

  /**
   * 更新 macOS 菜单栏托盘的标题文字
   *
   * @param {string} title - 显示在托盘图标旁边的文字（如 "🍅 24:59"）
   *
   * 调用链：
   *   timer.js → preload.js → ipcRenderer.invoke('update-tray-title', ...)
   *   → main.js ipcMain.handle('update-tray-title') → tray.setTitle()
   *
   * 每秒调用一次，让用户无需打开窗口就能看到剩余时间。
   */
  updateTray: (title) =>
    ipcRenderer.invoke('update-tray-title', title),

  /**
   * 隐藏窗口（最小化到系统托盘）
   *
   * 调用链：
   *   timer.js → preload.js → ipcRenderer.invoke('hide-window')
   *   → main.js ipcMain.handle('hide-window') → win.hide()
   *
   * macOS 下关闭按钮被拦截（main.js 中 win.on('close') preventDefault），
   * 所以用户点击关闭按钮时窗口只是隐藏，不会退出程序。
   * 这个函数也用于点击最小化按钮。
   */
  hideWindow: () =>
    ipcRenderer.invoke('hide-window'),
});
