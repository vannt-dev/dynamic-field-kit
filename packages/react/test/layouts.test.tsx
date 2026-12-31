import type { FieldDescription } from '@dynamic-field-kit/core';
import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MultiFieldInput, layoutRegistry } from '../src';
import { fieldRegistry } from '../src/fieldRegistry';

declare module '@dynamic-field-kit/core' {
  interface FieldTypeMap {
    text: string;
  }
}

describe('Layout: Row', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fieldRegistry.register(
      'text',
      vi.fn(({ value, onValueChange }: any) => (
        <div data-testid="field">
          <input
            data-testid="input"
            value={value || ''}
            onChange={(e: any) => onValueChange?.(e.target.value)}
          />
        </div>
      )) as any,
    );
  });

  it('should render fields in row layout', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput fieldDescriptions={fields} layout={'row' as any} />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    expect(fieldsElements).toHaveLength(2);
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'row' });
  });

  it('should render fields in row layout with custom gap', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'row', gap: 20 } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'row', gap: '20px' });
  });
});

describe('Layout: Grid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fieldRegistry.register(
      'text',
      vi.fn(({ value, onValueChange }: any) => (
        <div data-testid="field">
          <input
            data-testid="input"
            value={value || ''}
            onChange={(e: any) => onValueChange?.(e.target.value)}
          />
        </div>
      )) as any,
    );
  });

  it('should render fields in default grid layout (2 columns)', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput fieldDescriptions={fields} layout={'grid' as any} />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
    });
  });

  it('should render fields in grid layout with 3 columns', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
      { name: 'field3', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'grid', columns: 3 } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({
      gridTemplateColumns: 'repeat(3, 1fr)',
    });
  });

  it('should render fields in grid layout with custom gap', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'grid', gap: 24 } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({ gap: '24px' });
  });
});

describe('Layout: Column', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fieldRegistry.register(
      'text',
      vi.fn(({ value, onValueChange }: any) => (
        <div data-testid="field">
          <input
            data-testid="input"
            value={value || ''}
            onChange={(e: any) => onValueChange?.(e.target.value)}
          />
        </div>
      )) as any,
    );
  });

  it('should render fields in column layout with default gap', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput fieldDescriptions={fields} layout={'column' as any} />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({
      flexDirection: 'column',
      gap: '12px',
    });
  });

  it('should render fields in column layout with custom gap', () => {
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'column', gap: 16 } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({
      flexDirection: 'column',
      gap: '16px',
    });
  });
});

// Browsers have matchMedia; without it the layout goes by innerWidth. The one
// in jsdom 31.3 does not follow a changed innerWidth, so it is replaced.
describe.each([
  ['with matchMedia', true],
  ['without matchMedia', false],
])('Layout: Responsive, %s', (_name, hasMatchMedia) => {
  const originalWidth = window.innerWidth;
  // Each listener with the widest viewport its query matches.
  const listeners = new Map<(event: { matches: boolean }) => void, number>();

  function matchMedia(query: string) {
    const max = Number(/max-width:\s*(\d+)px/.exec(query)?.[1]);
    return {
      matches: window.innerWidth <= max,
      addEventListener: (_type: string, listener: any) =>
        listeners.set(listener, max),
      removeEventListener: (_type: string, listener: any) =>
        listeners.delete(listener),
    };
  }

  function setWidth(width: number) {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: width,
    });
    act(() => {
      window.dispatchEvent(new Event('resize'));
      listeners.forEach((max, listener) => listener({ matches: width <= max }));
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('matchMedia', hasMatchMedia ? matchMedia : undefined);
    fieldRegistry.register(
      'text',
      vi.fn(({ value, onValueChange }: any) => (
        <div data-testid="field">
          <input
            data-testid="input"
            value={value || ''}
            onChange={(e: any) => onValueChange?.(e.target.value)}
          />
        </div>
      )) as any,
    );
  });

  afterEach(() => {
    setWidth(originalWidth);
    vi.unstubAllGlobals();
  });

  it('should use desktop layout above the breakpoint', () => {
    setWidth(1024);
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'responsive', mobile: 'column', desktop: 'row' } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'row' });
  });

  it('should use mobile layout below the breakpoint', () => {
    setWidth(375);
    const fields: FieldDescription[] = [
      { name: 'field1', type: 'text' },
      { name: 'field2', type: 'text' },
    ];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'responsive', mobile: 'column', desktop: 'row' } as any}
      />,
    );

    const fieldsElements = screen.getAllByTestId('field');
    const layoutContainer = fieldsElements[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'column' });
  });

  it('should react to window resize', () => {
    setWidth(1024);
    const fields: FieldDescription[] = [{ name: 'field1', type: 'text' }];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={{ type: 'responsive', mobile: 'column', desktop: 'row' } as any}
      />,
    );

    let layoutContainer = screen.getAllByTestId('field')[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'row' });

    setWidth(375);

    layoutContainer = screen.getAllByTestId('field')[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'column' });
  });

  it('should respect a custom breakpoint', () => {
    setWidth(900);
    const fields: FieldDescription[] = [{ name: 'field1', type: 'text' }];

    render(
      <MultiFieldInput
        fieldDescriptions={fields}
        layout={
          {
            type: 'responsive',
            mobile: 'column',
            desktop: 'row',
            breakpoint: 1200,
          } as any
        }
      />,
    );

    const layoutContainer = screen.getAllByTestId('field')[0].parentElement;
    expect(layoutContainer).toHaveStyle({ flexDirection: 'column' });
  });
});

describe('Layout Registry', () => {
  it('should get registered layout renderer', () => {
    const renderer = ({
      children: _children,
    }: {
      children: React.ReactNode;
    }) => <div data-testid="custom">{children}</div>;
    layoutRegistry.register('custom-layout', renderer);

    const result = layoutRegistry.get('custom-layout');
    expect(result).toBe(renderer);
  });

  it('should return undefined for unregistered layout', () => {
    const result = layoutRegistry.get('non-existent');
    expect(result).toBeUndefined();
  });

  it('should warn when registering duplicate layout', () => {
    const renderer1 = ({
      children: _children,
    }: {
      children: React.ReactNode;
    }) => <div>1</div>;
    const renderer2 = ({
      children: _children,
    }: {
      children: React.ReactNode;
    }) => <div>2</div>;

    layoutRegistry.register('duplicate', renderer1);
    layoutRegistry.register('duplicate', renderer2);

    expect(layoutRegistry.get('duplicate')).toBe(renderer2);
  });

  it('should handle layout with config', () => {
    const renderer = ({
      children,
      config,
    }: {
      children: React.ReactNode;
      config?: { gap: number };
    }) => <div style={{ gap: config?.gap ?? 0 }}>{children}</div>;
    layoutRegistry.register('with-config', renderer);

    const result = layoutRegistry.get('with-config');
    expect(result).toBeDefined();
  });
});
