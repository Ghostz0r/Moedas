import { useEffect, useState } from "react";

// Consumes the FAB's one-shot "openCreate" route param to auto-open a
// screen's create modal, then clears the param so it doesn't re-fire on
// the next focus. The state derivation happens synchronously during render
// (React's documented "adjusting state" pattern) rather than inside a
// useEffect — calling setState directly in an effect body is flagged by
// react-hooks/set-state-in-effect as a cascading-render risk, and rightly
// so here: the effect below only ever touches the external navigation API,
// never this hook's own state.
export function useAutoOpenCreate(
  openCreateParam: boolean | undefined,
  setIsOpen: (open: boolean) => void,
  navigation: { setParams: (params: { openCreate: undefined }) => void },
) {
  const [handled, setHandled] = useState(false);

  if (openCreateParam && !handled) {
    setHandled(true);
    setIsOpen(true);
  } else if (!openCreateParam && handled) {
    setHandled(false);
  }

  useEffect(() => {
    if (handled) {
      navigation.setParams({ openCreate: undefined });
    }
    // navigation is expected stable across renders (React Navigation's own
    // guarantee) — intentionally excluded to avoid re-running on every
    // render of a caller that doesn't memoize its navigation reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handled]);
}
