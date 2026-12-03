import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '@/i18n';
import Login from './login';

const apiMock = vi.fn<(...args: unknown[]) => Promise<unknown>>();
vi.mock('@pickuply/api-client', async (orig) => ({
  ...(await orig<object>()),
  api: (...a: unknown[]) => apiMock(...a),
}));

const renderLogin = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Login', () => {
  beforeEach(() => {
    apiMock.mockReset();
  });

  it('validates the email before calling the API', async () => {
    renderLogin();
    await userEvent.type(screen.getByLabelText('E-mail'), 'not-an-email');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByText('Adresse e-mail invalide.')).toBeTruthy();
    expect(apiMock).not.toHaveBeenCalled();
  });

  it('shows a clear message for wrong credentials', async () => {
    const { ApiError } = await import('@pickuply/api-client');
    apiMock.mockRejectedValueOnce(new ApiError(401, 'INVALID_CREDENTIALS', 'nope'));
    renderLogin();
    await userEvent.type(screen.getByLabelText('E-mail'), 'owner@pickuply.dev');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Se connecter' }));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'E-mail ou mot de passe incorrect.',
    );
  });
});
