/** AnomaPay on BNB Smart Chain, from pay.v2.prod.heliax.app/configuration/all (2026-12-20). */
export const ERC20_FORWARDER = '0x4902fdf89caa9f5957892367fe6ef2fa65daa607'
/** Swap legs go through this contract: they are not a user depositing or withdrawing. */
export const CALL_FORWARDER = '0xd6809e7fee86a353986ddda268d081559b722bcc'
/** Previous forwarder. Its transfers move the old pool into the new one. */
export const LEGACY_FORWARDER = '0xde6a308ed57af26bfff059e6c550bd4908ac1840e'
export const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
/** First block the updater scans when there is no snapshot yet. */
export const FIRST_BLOCK = 133_000_000
