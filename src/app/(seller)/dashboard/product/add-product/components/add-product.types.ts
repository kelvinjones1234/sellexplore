export interface ImageData {
  file?: File;
  preview: string;
  progress: number;
  uploadedUrl?: string;
}

export interface ProductOption {
  id?: string | number;
  product?: number;
  options: string[];
  as_template?: boolean;
  template_name?: string | null;
  note?: {
    id: number;
    product: number;
    note: string;
    created_at: string;
    updated_at: string;
  } | null;
  created_at?: string;
  updated_at?: string;
}

export interface ProductFormValues {
  images: ImageData[];
  thumbnailIndex: number;
  details: {
    name: string;
    category: string;
    description: string;
    price: string;
    quantity: string;
    discountPrice: string;
    availability: boolean;
    hot_deal: boolean;
    recent: boolean;
    featured: boolean;
    extraInfo: string;
    options: ProductOption[];
  };
}

export interface CategoryResponse {
  id: string;
  name: string;
  image?: string | null;
}
