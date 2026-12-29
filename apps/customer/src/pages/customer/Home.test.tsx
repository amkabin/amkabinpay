import { describe, it, expect } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { Home } from './Home';

describe('Customer home', () => {
  it('renders no admin login links or internal administration references', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter><Home /></MemoryRouter>);
    });
    expect(container.textContent?.toLowerCase()).not.toContain('admin');
    expect(container.querySelector('a[href*="admin"]')).toBeNull();
    await act(async () => root.unmount());
  });

  it('shows a validation error for an invalid phone number', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(<MemoryRouter><Home /></MemoryRouter>);
    });
    const input = container.querySelector('input') as HTMLInputElement;
    await act(async () => {
      input.value = '123';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      container.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Enter a valid Safaricom number');
    await act(async () => root.unmount());
  });
});
