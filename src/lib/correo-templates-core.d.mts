export function buildFormacionNotificationTemplate(input?: {
  eventType: string;
  data?: Record<string, any>;
  appUrl?: string;
}):
  | { skip: true; reason: string }
  | {
      skip: false;
      to: string;
      subject: string;
      heading: string;
      paragraphs: string[];
      ctaLabel: string;
      ctaUrl: string;
    };
