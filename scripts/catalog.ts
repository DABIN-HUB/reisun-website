import { saleCatalog } from '../src/utils/catalog/sales.ts';
import { getBuildTime, readCatalog } from '../src/utils/catalog/catalog.ts';

const [operation, ...args] = process.argv.slice(2);
const usage = 'catalog validate';
try {
  if ((operation === '--help' || operation === undefined) && !args.length) console.log(usage);
  else if (operation === 'validate' && !args.length) {
    const c = readCatalog(getBuildTime());
    const options = saleCatalog();
    const models = new Set(options.map(({ modelId }) => modelId));
    console.log(
      JSON.stringify({
        ...Object.fromEntries(Object.entries(c).map(([key, value]) => [key, value.length])),
        startingPrices: models.size,
        options: options.length,
      })
    );
  } else throw new Error(usage);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
