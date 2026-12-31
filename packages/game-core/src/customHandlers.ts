import type { CustomCheckFn, CustomHandlerFn } from './effectTypes';

export const CUSTOM_HANDLERS: Record<string, CustomHandlerFn> = {};
export const CUSTOM_CHECKS: Record<string, CustomCheckFn> = {};

export function registerCustomHandler(id: string, fn: CustomHandlerFn): void {
  CUSTOM_HANDLERS[id] = fn;
}

export function registerCustomCheck(id: string, fn: CustomCheckFn): void {
  CUSTOM_CHECKS[id] = fn;
}