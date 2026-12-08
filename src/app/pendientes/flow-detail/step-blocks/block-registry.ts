import { Type } from '@angular/core';
import { ComiteDisbursementSumBlockComponent } from './comite-disbursement-sum-block/comite-disbursement-sum-block.component';
import { ComiteSessionReferenceBlockComponent } from './comite-session-reference-block/comite-session-reference-block.component';
import { VaultTransferInfoBlockComponent } from './vault-transfer-info-block/vault-transfer-info-block.component';
import { DefaultBlockComponent } from './default-block/default-block.component';
import { comiteSessionId } from '../../pending-item.logic';

export type BlockCategory = 'detail' | 'reference';

export interface RegisteredBlock {
  component: Type<unknown>;
  category: BlockCategory;
  /** Reference blocks are appended when this returns true for the pending item. */
  applies?: (step: any) => boolean;
}

/** Maps block key to component class and category for dynamic rendering. */
export const BLOCK_REGISTRY: Record<string, RegisteredBlock> = {
  comite_disbursement_sum: {
    component: ComiteDisbursementSumBlockComponent,
    category: 'detail'
  },
  vault_transfer_info: {
    component: VaultTransferInfoBlockComponent,
    category: 'detail'
  },
  comite_session: {
    component: ComiteSessionReferenceBlockComponent,
    category: 'reference',
    applies: (step) => comiteSessionId(step) != null
  }
};

/** Returns the component for a block key, or DefaultBlockComponent for unknown keys. */
export function getBlockComponent(key: string): Type<unknown> {
  return BLOCK_REGISTRY[key]?.component ?? DefaultBlockComponent;
}

/** Reference blocks that apply to this pending item, in registry order. */
export function referenceBlocksFor(step: any): Array<{ key: string; component: Type<unknown> }> {
  return Object.entries(BLOCK_REGISTRY)
    .filter(
      ([
        ,
        block
      ]) => block.category === 'reference' && !!block.applies?.(step)
    )
    .map(
      ([
        key,
        block
      ]) => ({ key, component: block.component })
    );
}

export { DefaultBlockComponent };
