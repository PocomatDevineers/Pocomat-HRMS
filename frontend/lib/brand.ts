interface Brand {
  name: string;
  logoSrc: string;
  phone: string;
  email: string;
  address: string;
}

export const BRAND: Brand = {
  name: "POCOMAT DEVINEERS",
  logoSrc: "/webdevineers.jpg", // put the original file in frontend/public/brand/
  phone: "9856068260",             // from the website banner, please verify
  email: "devineers@pocomat.com",  // from the website banner, please verify                 // TODO: company LinkedIn page URL
  address: "Mahendrapool-9, Pokhara",                     // TODO: office address
};