import { Drawer } from 'antd';
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type RefObject,
} from 'react';

import styles from './ResponsiveDrawer.module.scss';

type Props = Omit<
  ComponentProps<typeof Drawer>,
  'placement' | 'size' | 'styles'
> & {
  returnFocusRef?: RefObject<HTMLElement | null>;
};
const desktopQuery = '(min-width: 1024px)';

export const ResponsiveDrawer = ({ open, returnFocusRef, ...props }: Props) => {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia(desktopQuery).matches,
  );
  const [viewport, setViewport] = useState<CSSProperties>();
  const wasOpen = useRef(false);

  useEffect(() => {
    const justClosed = wasOpen.current && !open;
    wasOpen.current = Boolean(open);
    if (!justClosed || !returnFocusRef) return;

    const frame = requestAnimationFrame(() =>
      returnFocusRef.current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [open, returnFocusRef]);

  useEffect(() => {
    const query = window.matchMedia(desktopQuery);
    const update = () => setIsDesktop(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const visualViewport = window.visualViewport;
    if (!open || isDesktop || !visualViewport) return;

    const update = () => {
      const bottom = Math.max(
        0,
        window.innerHeight - visualViewport.height - visualViewport.offsetTop,
      );
      setViewport({
        '--drawer-viewport': `${visualViewport.height}px`,
        '--drawer-offset': `${bottom}px`,
      } as CSSProperties);
    };

    update();
    visualViewport.addEventListener('resize', update);
    visualViewport.addEventListener('scroll', update);

    return () => {
      visualViewport.removeEventListener('resize', update);
      visualViewport.removeEventListener('scroll', update);
    };
  }, [open, isDesktop]);

  return (
    <Drawer
      {...props}
      open={open}
      focusable={{ focusTriggerAfterClose: !returnFocusRef }}
      placement={isDesktop ? 'left' : 'bottom'}
      size={isDesktop ? 480 : 'auto'}
      rootClassName={styles.root}
      rootStyle={isDesktop ? undefined : viewport}
      styles={
        isDesktop
          ? undefined
          : { wrapper: { bottom: 'var(--drawer-offset, 0px)' } }
      }
    />
  );
};
