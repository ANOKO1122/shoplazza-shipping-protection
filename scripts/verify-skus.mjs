import fs from 'node:fs';
import path from 'node:path';
import {platform, app} from './platform.mjs';
import {inspectConfiguredProtectionSkus} from './sku-policy.mjs';

const name = process.argv[2];
if (!/^[a-z0-9-]+$/.test(name || '')) throw Error('Usage: verify-skus.mjs STORE');
const config = JSON.parse(fs.readFileSync(path.join(app, 'stores', name + '.json'), 'utf8'));
if (config.products?.length !== 2) throw Error('Expected two Shipping Protection products');

const inspection = inspectConfiguredProtectionSkus(config, id => platform(config.store, ['products', 'get', '--params', JSON.stringify({product_id: id})]).product);
console.log(JSON.stringify({store: config.store, ...inspection}));
if (!inspection.ok) process.exitCode = 1;
