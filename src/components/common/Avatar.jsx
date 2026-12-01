import { getInitials } from '../../utils/formatters';

export function Avatar({ src, name, size = 'md', presence, alt }) {
  const initials = getInitials(name);
  const label = alt || name || 'User avatar';

  return (
    <span className={`avatar avatar-${size}`} aria-label={!src ? label : undefined}>
      {src ? (
        <img src={src} alt={label} className="avatar-img" loading="lazy" />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
      {presence && (
        <span
          className={`presence-dot ${presence}`}
          title={`Status: ${presence}`}
          aria-hidden="true"
        />
      )}
    </span>
  );
}
