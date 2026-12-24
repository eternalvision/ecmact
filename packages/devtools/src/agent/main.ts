import { install } from '@dev/agent/install';
import { atTop } from '@dev/shared/top';

// `currentScript` says where the tools and the project are, and is there only while the script runs
atTop(() => void install(window, document.currentScript));
