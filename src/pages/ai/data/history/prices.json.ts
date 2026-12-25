import { BUILD_AT } from 'virtual:stellar-build';
import { jsonResponse, publicHistory } from '~/utils/catalog/public-data';

export const GET = () => jsonResponse(publicHistory(new Date(BUILD_AT)));
