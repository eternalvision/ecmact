import { expectTypeOf, it } from 'vitest';
import type { AgentMessage, PanelMessage } from '@dev/shared/messages';

it('names the messages of both ways', () => {
  expectTypeOf<AgentMessage['type']>().toEqualTypeOf<'copies' | 'errors'>();
  expectTypeOf<PanelMessage['type']>().toEqualTypeOf<'clear'>();
});
