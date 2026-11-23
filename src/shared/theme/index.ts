export const theme = {
    color: {
        background: '#f0f0f0',
        foreground: '#000000',
        surface: '#ffffff',
        muted: '#6b6b6b',
        border: '#d0d0d0',
        primary: '#208aef',
        danger: '#c62828',
    },
    spacing: {
        xs: 4,
        sm: 8,
        md: 16,
        lg: 24
    },
    radius: {
        sm: 2,
        md: 4,
        lg: 8
    }
}
export type Theme = typeof theme

export function themed<T>(styles: (theme: Theme) => T): T {
    return styles(theme)
}