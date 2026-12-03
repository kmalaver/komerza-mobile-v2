/** Component metrics shared by more than one component. */
export const sizes = {
  /** Height of fields and buttons. */
  control: {
    sm: 32,
    md: 40,
    lg: 48,
    /** Multiline fields. */
    textarea: 120,
  },
  icon: {
    xs: 16,
    sm: 20,
    md: 24,
    lg: 32,
  },
  /** Round icon buttons (Figma icon-button small/medium/large). */
  iconButton: {
    sm: 24,
    md: 32,
    lg: 40,
  },
  button: {
    minWidth: 160,
  },
  /** Track of progress bars. */
  progressBar: 8,
  /** Status tags and count badges. */
  tag: 24,
  /** Notification dot on icon buttons. */
  dot: 10,
  avatar: {
    sm: 32,
    md: 40,
    /** Profile header. */
    lg: 80,
  },
  /** Rows of pickers and option lists. */
  listRow: 48,
  /** Content height of the tab bar, without the bottom safe area. */
  tabBar: 72,
  border: {
    /** Default hairline of fields, cards and outline buttons. */
    thin: 1,
    /** Focus ring of fields. */
    focus: 3,
  },
  /** Extra touch area around small controls. */
  hitSlop: 12,
} as const;

export type IconSize = keyof typeof sizes.icon;
