import { describe, expect, it, vi } from 'vitest';
import type { KeyboardEvent } from 'react';
import { radioArrows } from '@/lib/radio-keys';

/** Minimal stand-ins for the radios in a button-based group. */
function group(n: number) {
  const radios = Array.from({ length: n }, (_, i) => ({ i, focus: vi.fn(), click: vi.fn() }));
  const currentTarget = { querySelectorAll: () => radios };
  const press = (key: string, at: number) => {
    const preventDefault = vi.fn();
    radioArrows({ key, target: radios[at], currentTarget, preventDefault } as unknown as KeyboardEvent<HTMLElement>);
    return preventDefault;
  };
  return { radios, press };
}

describe('radioArrows', () => {
  it('moves and selects with arrows, wrapping, and jumps with Home/End', () => {
    const { radios, press } = group(3);
    press('ArrowRight', 0);
    expect(radios[1]!.focus).toHaveBeenCalled();
    expect(radios[1]!.click).toHaveBeenCalled();
    press('ArrowLeft', 0);
    expect(radios[2]!.click).toHaveBeenCalledTimes(1);
    press('ArrowDown', 2);
    expect(radios[0]!.click).toHaveBeenCalledTimes(1);
    press('Home', 2);
    expect(radios[0]!.click).toHaveBeenCalledTimes(2);
    press('End', 0);
    expect(radios[2]!.click).toHaveBeenCalledTimes(2);
    press('ArrowUp', 1);
    expect(radios[0]!.click).toHaveBeenCalledTimes(3);
  });
  it('ignores other keys and focus outside the radios', () => {
    const { radios, press } = group(2);
    expect(press('Enter', 0)).not.toHaveBeenCalled();
    const preventDefault = vi.fn();
    radioArrows({ key: 'ArrowRight', target: {}, currentTarget: { querySelectorAll: () => radios }, preventDefault } as unknown as KeyboardEvent<HTMLElement>);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
