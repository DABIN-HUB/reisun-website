import { BUILD_AT } from 'virtual:stellar-build';
import { machineGuide } from '~/utils/catalog/machine-guide';

export const GET = () => machineGuide(new Date(BUILD_AT), true);
