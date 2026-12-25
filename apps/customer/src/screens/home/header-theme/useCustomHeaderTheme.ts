import { useMemo } from 'react';
import {
  readHeaderTheme,
  type HomeHeaderThemeConfig,
} from '../../../../../../packages/home-content/headerTheme.js';
import { useAppConfig } from '../../../api/appConfig';

/**
 * Reads the admin-managed Home header theme from app_content.copy.
 * Always falls back safely to disabled defaults when unconfigured or offline.
 */
export function useCustomHeaderTheme(): HomeHeaderThemeConfig {
  const { copy } = useAppConfig();
  return useMemo(() => readHeaderTheme(copy), [copy]);
}
