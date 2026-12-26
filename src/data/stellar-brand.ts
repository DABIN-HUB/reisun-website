import { publicContact } from './brand';

interface StellarBrand {
  readonly name: string;
  readonly shopName: string;
  readonly support: {
    readonly wechat: string;
    readonly email: string;
    /** Set to the path of an approved, authentic QR image when it is available. */
    readonly qrImage: `/${string}` | null;
  };
}

export const stellarBrand: StellarBrand = {
  name: '星核AI',
  shopName: '星核AI商城',
  support: { ...publicContact, qrImage: null },
};
