import {
  Children,
  Fragment,
  isValidElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent, CSSProperties, OptionHTMLAttributes, ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface PfSelectProps {
  children?: ReactNode;
  className?: string;
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  id?: string;
  name?: string;
  title?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  tabIndex?: number;
}

interface ParsedOption {
  value: string;
  label: ReactNode;
  disabled: boolean;
}

interface MenuPos {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
}

function toValueString(v: string | number | readonly string[] | undefined): string {
  if (v === undefined) return '';
  if (Array.isArray(v)) return String(v[0] ?? '');
  return String(v);
}

function collectOptions(nodes: ReactNode, out: ParsedOption[] = []): ParsedOption[] {
  Children.forEach(nodes, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment) {
      collectOptions((child.props as { children?: ReactNode }).children, out);
      return;
    }
    if (child.type === 'option') {
      const p = child.props as OptionHTMLAttributes<HTMLOptionElement>;
      const rawVal =
        p.value !== undefined
          ? String(p.value)
          : typeof p.children === 'string' || typeof p.children === 'number'
            ? String(p.children)
            : '';
      out.push({
        value: rawVal,
        label: p.children,
        disabled: Boolean(p.disabled),
      });
      return;
    }
    if (child.type === 'optgroup') {
      collectOptions((child.props as { children?: ReactNode }).children, out);
    }
  });
  return out;
}

export function PfSelect({
  children,
  className,
  value,
  defaultValue,
  onChange,
  disabled = false,
  id,
  name,
  title,
  style,
  tabIndex,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: PfSelectProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const activeOptRef = useRef<HTMLButtonElement | null>(null);

  const options = useMemo(() => collectOptions(children), [children]);
  const [innerValue, setInnerValue] = useState(() =>
    defaultValue !== undefined ? toValueString(defaultValue) : (options[0]?.value ?? ''),
  );
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos | null>(null);

  const currentValue = value !== undefined ? toValueString(value) : innerValue;
  const selected = useMemo(
    () => options.find((o) => o.value === currentValue) ?? options[0],
    [options, currentValue],
  );

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;
    const gap = 4;
    const spaceBelow = vh - rect.bottom - pad - gap;
    const spaceAbove = rect.top - pad - gap;
    const estHeight = Math.min(240, Math.max(options.length * 34 + 10, 72));
    const openUp = spaceBelow < Math.min(estHeight, 150) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(96, Math.min(240, openUp ? spaceAbove : spaceBelow));
    const measuredW = menuRef.current?.offsetWidth ?? 0;
    const minWidth = Math.max(rect.width, 148);
    const maxWidth = Math.max(148, vw - pad * 2);
    const menuW = Math.min(Math.max(measuredW, minWidth), maxWidth);
    let left = rect.left;
    if (left + menuW > vw - pad) left = vw - pad - menuW;
    if (left < pad) left = pad;

    setPos({
      top: openUp ? undefined : Math.round(rect.bottom + gap),
      bottom: openUp ? Math.round(vh - rect.top + gap) : undefined,
      left: Math.round(left),
      minWidth: Math.round(minWidth),
      maxWidth: Math.round(maxWidth),
      maxHeight: Math.round(maxHeight),
    });
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;
    activeOptRef.current?.scrollIntoView({ block: 'nearest' });

    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node | null;
      if (!target) return;
      if (btnRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onScroll = (ev: Event) => {
      const target = ev.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const handleSelect = (opt: ParsedOption) => {
    if (opt.disabled) return;
    if (value === undefined) setInnerValue(opt.value);
    setOpen(false);
    if (opt.value !== currentValue) {
      onChange?.({
        target: { value: opt.value },
        currentTarget: { value: opt.value },
      } as unknown as ChangeEvent<HTMLSelectElement>);
    }
    btnRef.current?.focus();
  };

  const triggerClass = className ? `${className} pf-dd-trigger` : 'pf-dd-trigger';

  return (
    <>
      <button
        ref={btnRef}
        id={id}
        name={name}
        type="button"
        title={title}
        style={style}
        disabled={disabled}
        tabIndex={tabIndex}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={triggerClass}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
      >
        <span className="pf-dd-label">{selected?.label ?? ''}</span>
        <svg
          className={open ? 'pf-dd-caret is-open' : 'pf-dd-caret'}
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M2.5 4.5L6 8L9.5 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="pf-dd-menu"
            style={
              pos
                ? {
                    top: pos.top,
                    bottom: pos.bottom,
                    left: pos.left,
                    minWidth: pos.minWidth,
                    maxWidth: pos.maxWidth,
                    maxHeight: pos.maxHeight,
                    visibility: 'visible',
                  }
                : {
                    top: 0,
                    left: 0,
                    visibility: 'hidden',
                  }
            }
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === currentValue;
              return (
                <button
                  key={`${opt.value}-${idx}`}
                  ref={isSelected ? activeOptRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  className={isSelected ? 'pf-dd-opt is-selected' : 'pf-dd-opt'}
                  onClick={() => handleSelect(opt)}
                >
                  <span className="pf-dd-opt-text">{opt.label}</span>
                  {isSelected && (
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 6.2L5 8.7L9.5 3.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}