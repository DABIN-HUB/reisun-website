import { BUILD_AT } from 'virtual:stellar-build';
import { jsonResponse, publicCatalog } from '~/utils/catalog/public-data';

export const GET = () => jsonResponse(publicCatalog(new Date(BUILD_AT)));
