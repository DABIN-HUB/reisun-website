import schema from '~/data/catalog/public-schema.v1.json';
import { jsonResponse } from '~/utils/catalog/public-data';

export const GET = () => jsonResponse(schema);
