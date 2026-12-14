import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { Chapter, MoyuPrefs } from '@/types';
import * as api from '@/services/api';
import { FONTS, fontStackOf, normalizeSettings } from '@/components/Reader/options';
import { useFonts } from '@/stores/fonts';
import { splitParagraphs } from '@/components/Reader/text';

interface Segment {
  chapter: Chapter;
  /** line 是原始行号，和阅读页的 data-para 一致，两边记的位置能对上 */
  paras: { text: string; line: number }[];
}

const DEFAULT_PREFS: MoyuPrefs = { bounds: null, opacity: 0, fontSize: 15, color: 'dark' };
// 用户一动手就不再自动对齐
const USER_EVENTS = ['wheel', 'keydown', 'pointerdown'] as const;
// 滚轮攒够这么多像素算一格，走一行；停手一会儿就清零，余量不带到下一次
const WHEEL_NOTCH = 100;
const WHEEL_IDLE = 200;

/** 摸鱼窗口：透明背景上只浮着正文，滚到章末自动接下一章 */
export default function Moyu() {
  const { bookId = '', chapterId = '' } = useParams<{ bookId: string; chapterId: string }>();
  const [search] = useSearchParams();
  const taskbar = search.get('taskbar') === '1';
  const bodyRef = useRef<HTMLDivElement>(null);
  const [prefs, setPrefs] = useState<MoyuPrefs>(DEFAULT_PREFS);
  const [font, setFont] = useState({ family: FONTS[0].css, lineHeight: 1.8 });
  const [segments, setSegments] = useState<Segment[]>([]);
  const [failed, setFailed] = useState(false);
  const chaptersRef = useRef<Chapter[]>([]);
  const loadingNext = useRef(false);
  // 视口顶部读到哪一章哪一段，退出时交给主窗口
  const posRef = useRef({ chapterId, para: Number(search.get('para')) || 0 });
  // 待对齐的目标段落：undefined 还没开始，null 已结束
  const alignRef = useRef<HTMLElement | null>();
  // 鼠标在不在窗口里：滚轮和上下键只有鼠标在窗口里时才生效
  const hoverRef = useRef(false);
  // 一行文字的高度，滚轮和上下键都按它走
  const lineRef = useRef(0);

  const lineHeight = taskbar ? Math.round(prefs.fontSize * font.lineHeight) : prefs.fontSize * font.lineHeight;
  useLayoutEffect(() => {
    lineRef.current = lineHeight;
  }, [lineHeight]);

  // 只有这个窗口的页面背景透明，主窗口不受影响
  useEffect(() => {
    document.documentElement.classList.add('moyu-window');
    void api.moyuReady();
    return () => document.documentElement.classList.remove('moyu-window');
  }, []);

  // 字号、字体和正文一起到位，定位段落时排版不会再变
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [p, s, list] = await Promise.all([api.getMoyuPrefs(), api.getSettings(), api.chapters(bookId)]);
      const st = normalizeSettings(s);
      await useFonts.getState().ensure(st.fontFamily);
      const chapter = list.find((c) => c.id === chapterId) || list[0];
      const first = chapter && await fetchSegment(chapter);
      if (cancelled) return;
      if (!first?.paras.length) {
        setFailed(true);
        return;
      }
      setPrefs(p);
      setFont({ family: fontStackOf(st.fontFamily, useFonts.getState().ready), lineHeight: st.lineHeight });
      chaptersRef.current = list;
      setSegments([first]);
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [bookId, chapterId]);

  // 第一章渲染出来后，滚到主窗口读到的那一段。目标靠近章末时一章的高度不够滚过去，
  // 要等下一章接上，所以在用户动手之前，每接上一章就再对齐一次
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || !segments.length) return;
    if (alignRef.current === undefined) {
      const { chapterId: ch, para } = posRef.current;
      // 记下的那一行可能已被清洗掉（空行），取它之后的第一段
      alignRef.current = [...body.querySelectorAll<HTMLElement>(`.moyu-para[data-ch="${CSS.escape(ch)}"]`)]
        .find((p) => Number(p.dataset.para) >= para) || null;
      const stop = () => {
        alignRef.current = null;
        for (const ev of USER_EVENTS) window.removeEventListener(ev, stop, true);
      };
      for (const ev of USER_EVENTS) window.addEventListener(ev, stop, true);
    }
    const el = alignRef.current;
    if (el) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top;
  }, [segments]);

  // 流的末尾一章到了就预取下一章，滚到章末时直接接上
  useEffect(() => {
    const last = segments[segments.length - 1];
    if (!last) return;
    const list = chaptersRef.current;
    const next = list[list.findIndex((c) => c.id === last.chapter.id) + 1];
    if (next) fetchSegment(next, true).catch(() => {});
  }, [segments]);

  const appendNext = async () => {
    const last = segments[segments.length - 1];
    if (!last || loadingNext.current) return;
    const list = chaptersRef.current;
    const next = list[list.findIndex((c) => c.id === last.chapter.id) + 1];
    if (!next) return;
    loadingNext.current = true;
    try {
      const seg = await fetchSegment(next);
      setSegments((s) => [...s, seg]);
    } finally {
      loadingNext.current = false;
    }
  };

  const onScroll = () => {
    const body = bodyRef.current;
    if (!body) return;
    const top = body.getBoundingClientRect().top;
    const paras = body.querySelectorAll<HTMLElement>('.moyu-para');
    for (const p of paras) {
      if (p.getBoundingClientRect().bottom > top + 1) {
        posRef.current = { chapterId: p.dataset.ch!, para: Number(p.dataset.para) };
        break;
      }
    }
    // 离章末不到一屏半就把下一章接上
    if (body.scrollHeight - body.scrollTop - body.clientHeight < body.clientHeight * 1.5) appendNext();
  };

  const exit = () => api.closeMoyu(posRef.current.chapterId, posRef.current.para);
  useEffect(() => api.onMoyuExitRequest(() => void exit()), []);

  // 一行一行地滚：滚轮攒够一格、方向键按一次，都只走一行文字的高度
  const stepLines = (n: number) => {
    const body = bodyRef.current;
    if (!body || !n) return;
    const line = lineRef.current;
    // 125% 缩放时每行有小数个物理像素，按绝对行号定位，避免累计偏移。
    body.scrollTop = taskbar ? (Math.round(body.scrollTop / line) + n) * line : body.scrollTop + n * line;
  };

  // 滚轮：鼠标在窗口里才生效，自带的连续滚动换成按行走
  useEffect(() => {
    let acc = 0;
    let idle = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!hoverRef.current) return;
      // 行/页模式的增量先换算成像素
      const unit = e.deltaMode === 1 ? lineRef.current : e.deltaMode === 2 ? window.innerHeight : 1;
      const delta = e.deltaY * unit;
      // 反向滚动时把之前攒的丢掉
      if (delta && Math.sign(delta) !== Math.sign(acc)) acc = 0;
      acc += delta;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => (acc = 0), WHEEL_IDLE);
      const steps = Math.trunc(acc / WHEEL_NOTCH);
      if (!steps) return;
      acc -= steps * WHEEL_NOTCH;
      stepLines(steps);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.clearTimeout(idle);
    };
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const body = bodyRef.current;
      if (!body || e.metaKey || e.ctrlKey || e.altKey) return;
      // 退出随时可用，其余按键要鼠标在窗口里才动，免得在别的窗口按键时误滚
      if (e.key === 'Escape') return void exit();
      if (!hoverRef.current) {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '].includes(e.key)) e.preventDefault();
        return;
      }
      const line = lineRef.current;
      // 翻一屏留一行重叠，方便接上文
      const page = Math.max(line, body.clientHeight - line);
      const scroll = (top: number) => {
        e.preventDefault();
        if (taskbar) stepLines(Math.sign(top));
        else body.scrollTop += top;
      };
      switch (e.key) {
        case 'ArrowDown': return scroll(line);
        case 'ArrowUp': return scroll(-line);
        case 'PageUp': return scroll(-page);
        case 'PageDown': return scroll(page);
        case ' ': return scroll(e.shiftKey ? -page : page);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // 无边框窗口：按住正文拖窗口，按住右下角改大小
  const dragWindow = (mode: 'move' | 'resize') => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    api.startMoyuDrag(mode).catch(() => {});
  };

  const light = prefs.color === 'light';

  return (
    <div
      className={`moyu${taskbar ? ' taskbar' : ''}${light ? ' light' : ''}`}
      style={{ background: light ? `rgba(20, 20, 19, ${prefs.opacity})` : `rgba(250, 249, 245, ${prefs.opacity})` }}
      onMouseEnter={() => (hoverRef.current = true)}
      onMouseMove={() => (hoverRef.current = true)}
      onMouseLeave={() => (hoverRef.current = false)}
    >
      <div
        className="moyu-body"
        ref={bodyRef}
        onScroll={onScroll}
        onPointerDown={taskbar ? undefined : dragWindow('move')}
        style={{ fontSize: prefs.fontSize, lineHeight: `${lineHeight}px`, fontFamily: font.family }}
      >
        {!segments.length && (failed ? '正文加载失败，请关闭后重试' : '正在加载正文…')}
        {segments.map(({ chapter, paras }) => (
          <section key={chapter.id}>
            {!taskbar && <div className="moyu-title">{chapter.title}</div>}
            {paras.map(({ text, line }) => (
              <p key={line} className="moyu-para" data-ch={chapter.id} data-para={line}>{text}</p>
            ))}
          </section>
        ))}
      </div>

      {/* 侧边单独占一列，只放关闭按钮，不压在正文上 */}
      <div className="moyu-side">
        <button className="moyu-close" title="退出摸鱼（Esc）" onClick={exit}>×</button>
      </div>

      {!taskbar && <div className="moyu-resize" onPointerDown={dragWindow('resize')} />}
    </div>
  );
}

// 已请求的章节，预取和真正接章共用同一个请求；失败的不留，下次重新请求
const segCache = new Map<string, Promise<Segment>>();

function fetchSegment(chapter: Chapter, prefetch = false): Promise<Segment> {
  let p = segCache.get(chapter.id);
  if (!p) {
    p = api.chapterContent(chapter.id, prefetch).then(({ content, partial }) => {
      // 网页版残章不缓存，下次接到这章重新取
      if (partial) segCache.delete(chapter.id);
      return { chapter, paras: splitParagraphs(content || '') };
    });
    p.catch(() => segCache.delete(chapter.id));
    segCache.set(chapter.id, p);
  }
  return p;
}
