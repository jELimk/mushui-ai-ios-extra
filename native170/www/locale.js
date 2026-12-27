'use strict';

window.MizukiLocales = (() => {
  const resolve = (choice = 'system', system = navigator.language) => {
    if (choice === 'zh') return 'zh-Hant';
    if (choice === 'zh-Hans' || choice === 'zh-Hant' || choice === 'en') return choice;
    const tag = String(system || '').toLowerCase().replaceAll('_', '-');
    if (/^en(?:-|$)/.test(tag)) return 'en';
    if (!/^zh(?:-|$)/.test(tag)) return 'zh-Hant';
    const parts = tag.split('-');
    if (parts.includes('hant')) return 'zh-Hant';
    if (parts.includes('hans')) return 'zh-Hans';
    return parts.some(part => ['tw', 'hk', 'mo'].includes(part)) ? 'zh-Hant' : 'zh-Hans';
  };

  const terms = {
    '帐号': '账号',
    '初始化设置': '初始设置',
    '短影音': '短视频',
    '刷视频窗口': '刷短视频窗口',
    '刷影片': '刷短视频',
    '视频窗口': '短视频窗口',
    '通知与装置': '通知与设备',
    '应用锁定管理员': '应用锁管理员',
    'APP 锁定管理员': '应用锁管理员',
    'App 锁定管理员': '应用锁管理员',
    'APP 锁': '应用锁',
    'App 锁': '应用锁',
    '使用情况存取权': '使用情况访问权限',
    '使用情况存取': '使用情况访问权限',
    '使用情况访问权': '使用情况访问权限',
    '特殊星星': '特别关注',
    '我的最爱': '收藏',
    '最爱联系人': '常用联系人',
    '搜寻': '搜索',
    '搜寻聊天': '搜索聊天',
    '开启设置': '打开设置',
    '建立 AI': '创建 AI',
    '建立群组': '创建群聊',
    '建立新聊天': '发起新聊天',
    '群组名称': '群聊名称',
    '群组通知': '群聊通知',
    '群组成员': '群成员',
    '群组': '群聊',
    '登入': '登录',
    '登出': '退出登录',
    '注销帐号': '注销账号',
    '取消帐户': '注销账号',
    '汇入': '导入',
    '汇出': '导出',
    '档案': '文件',
    '档案大小': '文件大小',
    '寄送验证码': '发送验证码',
    '已寄出': '已发送',
    '寄到邮箱': '发送到邮箱',
    '金钥': '密钥',
    '连线': '连接',
    '网址列': '地址栏',
    '自订头象': '自定义头像',
    '自订': '自定义',
    '只限桌面端': '仅限电脑端',
    '视窗': '窗口',
    '螢幕': '屏幕',
    '桌宠': '桌面宠物',
    '背景活动': '后台活动',
    '背景服务': '后台服务',
    '背景执行': '后台运行',
    '执行于背景': '在后台运行',
    '剪贴簿': '剪贴板',
    '相簿': '相册',
    '音效板': '音效面板',
    '播放清单': '播放列表',
    '辨识': '识别',
    '上传档': '上传文件',
    '打开档': '打开文件',
    '解除安装': '卸载',
    '放大阅读': '放大查看',
    '载入': '加载',
    '目前装置': '当前设备',
    '此装置': '此设备',
    '这台装置': '这台设备',
  };
  const glossary = new RegExp(Object.keys(terms).sort((a, b) => b.length - a.length).join('|'), 'g');
  let convert;
  const simplify = (text) => {
    if (!/[\u3400-\u9fff]/.test(text)) return text;
    convert ||= OpenCC.Converter({ from: 'twp', to: 'cn' });
    return convert(text).replace(glossary, word => terms[word]);
  };

  return { resolve, simplify };
})();
