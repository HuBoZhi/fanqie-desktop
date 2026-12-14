import { isTauri } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { native } from './native';

const noop = () => Promise.resolve({ books: [], total: 0, hasMore: false });
const noopNull = () => Promise.resolve(null);
const noopArr = () => Promise.resolve([]);
const noopSettings = () => Promise.resolve({
  fontSize: 18,
  lineHeight: 1.8,
  pageWidth: 720,
  comicWidth: 0,
  theme: 'auto' as const,
  fontFamily: 'serif' as const,
  readingMode: 'scroll' as const,
  paraSpacing: 0.6,
  indent: true,
});

const fallback: NativeAPI = {
  search: noop,
  bookDetail: noopNull,
  chapters: noopArr,
  chapterContent: () => Promise.resolve({ content: '', fontCss: '' }),
  offlineStart: () => Promise.reject(new Error('请在桌面客户端中下载离线')),
  offlinePause: noopNull,
  offlineDelete: () => Promise.resolve(),
  offlineStatus: noopNull,
  offlineList: noopArr,
  commentStats: () => Promise.resolve({}),
  commentList: () => Promise.resolve({ comments: [], cursor: '', hasMore: false, total: 0 }),
  commentReplies: () => Promise.resolve({ replies: [], cursor: '', hasMore: false }),
  commentAdd: () => Promise.reject(new Error('请在桌面客户端中发段评')),
  commentReply: () => Promise.reject(new Error('请在桌面客户端中回复')),
  commentDigg: () => Promise.reject(new Error('请在桌面客户端中点赞')),
  commentEmojis: () => Promise.resolve({}),
  audioTones: noopArr,
  audioPlayInfo: () => Promise.reject(new Error('请在桌面客户端中听书')),
  audioTimepoints: noopArr,
  audioNarration: () => Promise.reject(new Error('请在桌面客户端中听书')),
  categories: () => Promise.resolve([]),
  ranking: noop,
  rankBoards: noopArr,
  rankBoard: (id) => Promise.resolve({ id, name: '', desc: '', books: [], total: 0, hasMore: false }),
  getBookshelf: noopArr,
  addToBookshelf: noopArr as NativeAPI['addToBookshelf'],
  removeFromBookshelf: noopArr as NativeAPI['removeFromBookshelf'],
  updateBookshelfItem: noopArr as NativeAPI['updateBookshelfItem'],
  replaceBookshelf: (items) => Promise.resolve(items),
  getShelfGroups: () => Promise.resolve({ groups: [], books: {} }),
  saveShelfGroups: (groups) => Promise.resolve(groups),
  getQrcode: () => Promise.reject(new Error('请在桌面客户端中登录')),
  checkQrcode: () => Promise.resolve({ status: 'new' as const }),
  getUser: noopNull,
  logout: () => Promise.resolve(),
  getCloudShelf: noopArr,
  getReadHistory: noopArr,
  addToCloudShelf: () => Promise.resolve(),
  removeFromCloudShelf: () => Promise.resolve(),
  updateCloudProgress: () => Promise.resolve(),
  getBookmarks: noopArr,
  saveBookmarks: (_id, list) => Promise.resolve(list),
  getSettings: noopSettings,
  saveSettings: noopSettings as NativeAPI['saveSettings'],
  fontList: noopArr,
  fontImport: () => Promise.reject(new Error('请在桌面客户端中导入字体')),
  fontData: () => Promise.reject(new Error('请在桌面客户端中使用导入的字体')),
  fontRemove: noopArr,
  getAppearance: () => Promise.resolve('system' as const),
  setAppearance: (mode) => Promise.resolve(mode),
  openLogDir: () => Promise.reject(new Error('请在桌面客户端中查看日志')),
  getBossKey: () => Promise.resolve({ accelerator: 'Alt+Q', registered: true }),
  setBossKey: (accelerator) => Promise.resolve({ accelerator, registered: !!accelerator }),
  openMoyu: () => Promise.resolve(),
  closeMoyu: () => Promise.resolve(),
  startMoyuDrag: () => Promise.resolve(),
  getMoyuPrefs: () => Promise.resolve({ bounds: null, opacity: 0, fontSize: 15, color: 'dark' as const }),
  saveMoyuPrefs: (patch) => Promise.resolve({ bounds: null, opacity: 0, fontSize: 15, color: 'dark' as const, ...patch }),
  onMoyuExit: () => () => {},
  // 浏览器里预览时退回网页全屏
  isFullScreen: () => Promise.resolve(!!document.fullscreenElement),
  toggleFullScreen: () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
  onFullScreenChange: (cb) => {
    const listener = () => cb(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', listener);
    return () => document.removeEventListener('fullscreenchange', listener);
  },
};

const api = isTauri() ? native : fallback;

export const search = api.search.bind(api);
export const bookDetail = api.bookDetail.bind(api);
export const chapters = api.chapters.bind(api);
export const chapterContent = api.chapterContent.bind(api);
export const offlineStart = api.offlineStart.bind(api);
export const offlinePause = api.offlinePause.bind(api);
export const offlineDelete = api.offlineDelete.bind(api);
export const offlineStatus = api.offlineStatus.bind(api);
export const offlineList = api.offlineList.bind(api);
export const commentStats = api.commentStats.bind(api);
export const commentList = api.commentList.bind(api);
export const commentReplies = api.commentReplies.bind(api);
export const commentAdd = api.commentAdd.bind(api);
export const commentReply = api.commentReply.bind(api);
export const commentDigg = api.commentDigg.bind(api);
export const audioTones = api.audioTones.bind(api);
export const audioPlayInfo = api.audioPlayInfo.bind(api);
export const audioTimepoints = api.audioTimepoints.bind(api);
export const audioNarration = api.audioNarration.bind(api);
export const commentEmojis = api.commentEmojis.bind(api);
export const categories = api.categories.bind(api);
export const ranking = api.ranking.bind(api);
export const rankBoards = api.rankBoards.bind(api);
export const rankBoard = api.rankBoard.bind(api);

export const getBookshelf = api.getBookshelf.bind(api);
export const addToBookshelf = api.addToBookshelf.bind(api);
export const removeFromBookshelf = api.removeFromBookshelf.bind(api);
export const updateBookshelfItem = api.updateBookshelfItem.bind(api);

export const replaceBookshelf = api.replaceBookshelf.bind(api);
export const getShelfGroups = api.getShelfGroups.bind(api);
export const saveShelfGroups = api.saveShelfGroups.bind(api);

export const getQrcode = api.getQrcode.bind(api);
export const checkQrcode = api.checkQrcode.bind(api);
export const getUser = api.getUser.bind(api);
export const logout = api.logout.bind(api);
export const getCloudShelf = api.getCloudShelf.bind(api);
export const getReadHistory = api.getReadHistory.bind(api);
export const addToCloudShelf = api.addToCloudShelf.bind(api);
export const removeFromCloudShelf = api.removeFromCloudShelf.bind(api);
export const updateCloudProgress = api.updateCloudProgress.bind(api);

export const getBookmarks = api.getBookmarks.bind(api);
export const saveBookmarks = api.saveBookmarks.bind(api);
export const getSettings = api.getSettings.bind(api);
export const saveSettings = api.saveSettings.bind(api);
export const fontList = api.fontList.bind(api);
export const fontImport = api.fontImport.bind(api);
export const fontData = api.fontData.bind(api);
export const fontRemove = api.fontRemove.bind(api);
export const getAppearance = api.getAppearance.bind(api);
export const setAppearance = api.setAppearance.bind(api);
export const openLogDir = api.openLogDir.bind(api);
export const getBossKey = api.getBossKey.bind(api);
export const setBossKey = api.setBossKey.bind(api);
export const isFullScreen = api.isFullScreen.bind(api);
export const toggleFullScreen = api.toggleFullScreen.bind(api);
export const onFullScreenChange = api.onFullScreenChange.bind(api);

export const openMoyu = api.openMoyu.bind(api);
export const moyuReady = () => isTauri() ? emit('moyu:ready') : Promise.resolve();
export const onMoyuExitRequest = (exit: () => void) => {
  if (!isTauri()) return;
  const subscription = listen('moyu:request-exit', exit);
  return () => { void subscription.then((unlisten) => unlisten()); };
};
export const closeMoyu = api.closeMoyu.bind(api);
export const startMoyuDrag = api.startMoyuDrag.bind(api);
export const getMoyuPrefs = api.getMoyuPrefs.bind(api);
export const saveMoyuPrefs = api.saveMoyuPrefs.bind(api);
export const onMoyuExit = api.onMoyuExit.bind(api);
