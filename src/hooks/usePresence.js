import { useEffect, useMemo, useState } from 'react';
import { subscribeToPresence } from '../services/presenceService';

export function usePresence(uids) {
  const [presenceState, setPresenceState] = useState({ key: '', map: {} });

  const key = useMemo(() => {
    const unique = [...new Set((uids || []).filter(Boolean))].sort();
    return unique.join(',');
  }, [uids]);

  useEffect(() => {
    if (!key) {
      return undefined;
    }
    const ids = key.split(',');
    return subscribeToPresence(ids, (map) => {
      setPresenceState({ key, map });
    });
  }, [key]);

  if (!key || presenceState.key !== key) {
    return {};
  }
  return presenceState.map;
}
