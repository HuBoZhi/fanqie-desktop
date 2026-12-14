import { useEffect, useState } from 'react';
import { Modal, Segmented, Switch, message } from 'antd';
import * as api from '@/services/api';
import type { BossKey, MoyuPrefs, TaskbarSide } from '@/types';

const isMac = navigator.userAgent.includes('Mac');
const isWindows = navigator.userAgent.includes('Windows');
const DEFAULT_BOSS_KEY = 'Alt+Q';
const MODIFIER_KEYS = ['Alt', 'Control', 'Shift', 'Meta', 'OS'];

const modLabel: Record<string, string> = isMac
  ? { Alt: '⌥', Control: '⌃', Shift: '⇧', Super: '⌘' }
  : { Alt: 'Alt', Control: 'Ctrl', Shift: 'Shift', Super: 'Win' };

const keyLabel: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
};

/** "Alt+KeyQ" 显示成 ⌥+Q（Windows / Linux 为 Alt+Q） */
export function formatAccelerator(accelerator: string) {
  return accelerator
    .split('+')
    .map((t) => modLabel[t] ?? keyLabel[t] ?? t.replace(/^(Key|Digit)/, ''))
    .join('+');
}

// 用 e.code 记物理按键，⌥ 组合在 macOS 上 e.key 会变成特殊字符
function toAccelerator(e: KeyboardEvent) {
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  return [...mods, e.code].join('+');
}

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function SettingsModal({ open, onClose }: Props) {
  const [bossKey, setBossKey] = useState<BossKey | null>(null);
  const [recording, setRecording] = useState(false);
  const [moyu, setMoyu] = useState<MoyuPrefs>();
  const [savingMoyu, setSavingMoyu] = useState(false);

  useEffect(() => {
    if (!open || !isWindows) return;
    let cancelled = false;
    setMoyu(undefined);
    api.getMoyuPrefs().then((prefs) => {
      if (!cancelled) setMoyu(prefs);
    }).catch(() => {
      if (!cancelled) message.error('读取摸鱼设置失败');
    });
    return () => { cancelled = true; };
  }, [open]);

  const saveMoyu = async (patch: Partial<MoyuPrefs>) => {
    setSavingMoyu(true);
    try {
      setMoyu(await api.saveMoyuPrefs(patch));
    } catch {
      message.error('保存摸鱼设置失败，请重试');
    } finally {
      setSavingMoyu(false);
    }
  };

  useEffect(() => {
    if (open) api.getBossKey().then(setBossKey);
    else setRecording(false);
  }, [open]);

  const save = async (accelerator: string) => {
    try {
      setBossKey(await api.setBossKey(accelerator));
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    if (!recording) return;
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (MODIFIER_KEYS.includes(e.key)) return;
      if (e.key === 'Escape' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        setRecording(false);
        return;
      }
      if (!e.altKey && !e.ctrlKey && !e.metaKey) {
        message.warning(`要带上 ${isMac ? '⌘ / ⌥ / ⌃' : 'Ctrl / Alt / Win'} 中的至少一个，免得打字时误触`);
        return;
      }
      setRecording(false);
      save(toAccelerator(e));
    };
    window.addEventListener('keydown', handler, true);
    return () => window.removeEventListener('keydown', handler, true);
  }, [recording]);

  const enabled = !!bossKey?.accelerator;

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={440} centered title="设置">
      <section className="settings-section">
        <div className="settings-row">
          <div>
            <h3>老板键</h3>
            <p>全局生效，在其他 App 里按也能一键隐藏所有窗口，再按一次恢复</p>
          </div>
          <Switch
            checked={enabled}
            disabled={!bossKey}
            onChange={(on) => save(on ? DEFAULT_BOSS_KEY : '')}
          />
        </div>
        {enabled && (
          <div className="settings-row">
            <button
              className={`shortcut-recorder${recording ? ' recording' : ''}`}
              onClick={() => setRecording((r) => !r)}
            >
              {recording ? '请按下新的快捷键，Esc 取消' : formatAccelerator(bossKey.accelerator)}
            </button>
            {bossKey.accelerator !== DEFAULT_BOSS_KEY && (
              <button className="settings-link" onClick={() => save(DEFAULT_BOSS_KEY)}>恢复默认</button>
            )}
          </div>
        )}
        {enabled && !bossKey.registered && (
          <p className="settings-warn">这个快捷键被其他 App 占用，暂时无法使用，换一个试试</p>
        )}
      </section>
      {isWindows && (
        <section className="settings-section">
          <div>
            <h3>摸鱼正文位置</h3>
            <p>下次进入摸鱼时生效。自动模式会选择任务栏最宽的空白处。</p>
          </div>
          <Segmented<TaskbarSide>
            block
            aria-label="摸鱼正文位置"
            disabled={!moyu || savingMoyu}
            value={moyu?.taskbarSide ?? 'auto'}
            onChange={(taskbarSide) => saveMoyu({ taskbarSide })}
            options={[
              { label: '自动', value: 'auto' },
              { label: '任务栏左侧', value: 'left' },
              { label: '任务栏右侧', value: 'right' },
            ]}
          />
          <div className="settings-row">
            <div>
              <h3>远程显示摸鱼正文</h3>
              <p>使用远程桌面或串流时请开启。开启后，截图和屏幕共享也能看到正文。</p>
            </div>
            <Switch
              aria-label="远程显示摸鱼正文"
              checked={moyu?.allowScreenCapture === true}
              disabled={!moyu || savingMoyu}
              onChange={(allowScreenCapture) => saveMoyu({ allowScreenCapture })}
            />
          </div>
          <p>找不到正文时，按 <strong>Ctrl + Shift + F9</strong> 或点击系统托盘里的番茄小说图标，返回阅读页。</p>
        </section>
      )}
    </Modal>
  );
}
