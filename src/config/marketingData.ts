export type CampaignChannel = 'email' | 'social' | 'search' | 'display' | 'event';
export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: CampaignChannel;
  divisionCode: string;
  budgetUsd: number;
  spendUsd: number;
  conversions: number;
  revenueUsd: number;
  linkedCouponCode: string;
  status: CampaignStatus;
  startDate: string;
  endDate: string;
  notes: string;
}

export type SocialPlatform = 'instagram' | 'linkedin' | 'facebook' | 'tiktok' | 'x' | 'youtube';
export type SocialPostStatus = 'draft' | 'scheduled' | 'published';

export interface SocialPost {
  id: string;
  platform: SocialPlatform;
  divisionCode: string;
  title: string;
  caption: string;
  scheduledDate: string;
  status: SocialPostStatus;
  targetUrl: string;
}

export type BroadcastStatus = 'draft' | 'scheduled' | 'sent';

export interface EmailBroadcast {
  id: string;
  subject: string;
  audienceSegment: string;
  divisionCode: string;
  recipientsCount: number;
  linkedCouponCode: string;
  scheduledDate: string;
  status: BroadcastStatus;
  bodyPreview: string;
}

export interface MarketingOperationsState {
  campaigns: MarketingCampaign[];
  socialPosts: SocialPost[];
  emailBroadcasts: EmailBroadcast[];
}

export const MARKETING_OPS_STORAGE_KEY = 'ellohiwmcorporation_marketing_ops_v1';

export const DEFAULT_MARKETING_OPS_STATE: MarketingOperationsState = {
  campaigns: [],
  socialPosts: [],
  emailBroadcasts: [],
};

export function loadMarketingOpsState(): MarketingOperationsState {
  try {
    const raw = localStorage.getItem(MARKETING_OPS_STORAGE_KEY);
    if (!raw) return DEFAULT_MARKETING_OPS_STATE;
    const parsed = JSON.parse(raw) as Partial<MarketingOperationsState>;
    return {
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
      socialPosts: Array.isArray(parsed.socialPosts) ? parsed.socialPosts : [],
      emailBroadcasts: Array.isArray(parsed.emailBroadcasts) ? parsed.emailBroadcasts : [],
    };
  } catch {
    return DEFAULT_MARKETING_OPS_STATE;
  }
}

export function saveMarketingOpsState(state: MarketingOperationsState): void {
  try {
    localStorage.setItem(MARKETING_OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetMarketingOpsState(): MarketingOperationsState {
  try {
    localStorage.removeItem(MARKETING_OPS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_MARKETING_OPS_STATE;
}
