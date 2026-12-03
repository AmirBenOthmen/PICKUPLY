import { Button, StatusPill, ThemeProvider } from '@pickuply/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('react-native-reanimated', () => jest.requireActual<object>('./mocks/reanimated'));
jest.mock('expo-haptics', () => ({
  impactAsync: () => Promise.resolve(),
  ImpactFeedbackStyle: { Light: 'light' },
}));

describe('ui-native components', () => {
  it('renders an accessible status pill', async () => {
    await render(
      <ThemeProvider>
        <StatusPill status="READY" label="Prête à récupérer" />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('Prête à récupérer')).toBeTruthy();
  });

  it('fires button presses and blocks them while loading', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(
      <ThemeProvider>
        <Button label="Commander" onPress={onPress} />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commander' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    await rerender(
      <ThemeProvider>
        <Button label="Commander" onPress={onPress} loading />
      </ThemeProvider>,
    );
    expect(screen.getByRole('button').props.accessibilityState).toMatchObject({
      busy: true,
      disabled: true,
    });
  });
});
