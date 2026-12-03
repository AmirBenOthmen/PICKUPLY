import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '@/i18n';
import { KpiCard } from './kpi-card';
import { StatusBadge } from './status-badge';

describe('KpiCard', () => {
  it('shows a positive delta as good when higher is better', () => {
    render(<KpiCard label="CA" value="1 200 DT" current={1200} previous={1000} />);
    const delta = screen.getByText(/\+20\.0 %/);
    expect(delta.className).toContain('text-success');
  });

  it('flips the color when lower is better (prep time)', () => {
    render(
      <KpiCard label="Prep" value="14 min" current={14} previous={10} higherIsBetter={false} />,
    );
    expect(screen.getByText(/\+40\.0 %/).className).toContain('text-destructive');
  });

  it('omits the delta without a previous value', () => {
    render(<KpiCard label="Clients" value="3" current={3} previous={0} />);
    expect(screen.queryByText(/%/)).toBeNull();
  });
});

describe('StatusBadge', () => {
  it('labels statuses with token colors', () => {
    render(<StatusBadge status="READY" />);
    const badge = screen.getByText('Prête');
    expect(badge.getAttribute('style')).toContain('--pk-status-ready-soft');
  });
});
