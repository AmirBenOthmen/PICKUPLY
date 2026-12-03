const en = {
  common: {
    retry: 'Try again',
    cancel: 'Cancel',
    confirm: 'Confirm',
    close: 'Close',
    errorTitle: 'Something went wrong',
    errorBody: 'Check the connection and try again.',
  },
  auth: {
    title: 'Staff sign in',
    subtitle: 'Kitchen and counter app',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in',
    invited: 'I received an invitation code',
    setTitle: 'Set your password',
    code: 'Invitation code',
    newPassword: 'New password',
    save: 'Save password',
    saved: 'Password saved. You can sign in now.',
    errors: {
      INVALID_CREDENTIALS: 'Email or password is incorrect.',
      INVALID_RESET_TOKEN: 'This code is invalid or expired.',
      ACCOUNT_SUSPENDED: 'This account is suspended.',
    },
  },
  branches: {
    title: 'Choose your branch',
    empty: 'You are not assigned to any branch yet. Ask your manager.',
  },
  tabs: {
    board: 'Orders',
    scan: 'Scan',
    availability: 'Menu',
    stats: 'Today',
    settings: 'Settings',
  },
  board: {
    columns: { PENDING: 'New', CONFIRMED: 'Accepted', PREPARING: 'Preparing', READY: 'Ready' },
    empty: 'No orders here',
    emptyAll: 'All clear! New orders will appear instantly.',
    newOrder: 'New order #{{number}}',
    live: 'Live',
    offline: 'Connection lost — reconnecting…',
    forbidden: 'You no longer have access to this branch.',
    late: 'Late',
    elapsed: '{{min}} min',
    items_one: '{{count}} item',
    items_other: '{{count}} items',
    actions: {
      accept: 'Accept',
      reject: 'Reject',
      start: 'Start preparing',
      ready: 'Mark ready',
      handOver: 'Hand over',
    },
    rejectTitle: 'Reject this order?',
    rejectReasons: ['Out of stock', 'Kitchen closed', 'Too busy', 'Other'],
    stale: 'This order was updated on another device. Board refreshed.',
    notes: 'Note',
  },
  order: {
    title: 'Order #{{number}}',
    customer: 'Customer',
    history: 'History',
    total: 'Total',
    cash: 'Cash at pickup',
  },
  scan: {
    title: 'Scan pickup code',
    hint: 'Point the camera at the customer’s QR code',
    permission: 'Camera access is needed to scan pickup codes.',
    allow: 'Allow camera',
    success: 'Order #{{number}} handed over',
    successBody: 'Customer: {{name}}',
    next: 'Scan next',
    manual: 'Enter order number',
    manualPlaceholder: 'e.g. 042',
    manualSubmit: 'Hand over',
    notFound: 'No ready order with this number.',
    errors: {
      ALREADY_PICKED_UP: 'Already picked up',
      ORDER_NOT_READY: 'Not ready yet',
      ORDER_OTHER_BRANCH: 'This order belongs to another branch',
      INVALID_TRACKING_TOKEN: 'Invalid code',
    },
  },
  availability: {
    title: 'Menu availability',
    hint: 'Sold out? Switch it off — customers see it instantly.',
    available: 'Available',
    soldOut: 'Sold out',
  },
  stats: {
    title: 'Today',
    orders: 'Orders',
    completed: 'Completed',
    cancelled: 'Cancelled',
    active: 'In progress',
    revenue: 'Revenue',
    avgPrep: 'Avg. prep time',
    minutes: '{{value}} min',
    perHour: 'Orders per hour',
    none: '—',
  },
  settings: {
    title: 'Settings',
    branch: 'Branch',
    change: 'Change',
    sound: 'New order sound',
    theme: 'Appearance',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    language: 'Language',
    languages: { system: 'System', fr: 'Français', en: 'English', ar: 'العربية' },
    signOut: 'Sign out',
    rtlRestart: 'Restart the app to apply the right-to-left layout.',
  },
};
export default en;
type Widen<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? Widen<U>[]
    : { [K in keyof T]: Widen<T[K]> } & Partial<Record<ExtraPlurals<keyof T>, string>>;
/** Languages such as Arabic need more plural forms than English (`_zero`, `_two`, `_few`, `_many`). */
type ExtraPlurals<K> = K extends `${infer Base}_other`
  ? `${Base}_${'zero' | 'two' | 'few' | 'many'}`
  : never;
export type Translation = Widen<typeof en>;
