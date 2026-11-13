export interface ServiceIssue { key: 'damaged' | 'lost' | 'stolen' | 'delayed'; title: string; description: string; }
export const serviceDetails: Readonly<{ title: string; introduction: string; issues: ServiceIssue[]; completionNote: string; footer: string }>;
export type ServicePolicyBasis = 'shipment' | 'completion';
export function serviceWindowRules(basis?: ServicePolicyBasis): Partial<Record<ServiceIssue['key'], string>>;
export function servicePolicyBasis(version?: string): ServicePolicyBasis | undefined;
export function popoverPosition(anchor: { top: number; right: number; bottom: number }, panel: { height: number }, viewport: { width: number; height: number }): { width: number; maxHeight: number; left: number; top: number };
export function attachInfoPopover(button: HTMLButtonElement, panel: HTMLDivElement): () => void;
export const infoButtonMarkup: string;
export function mountServiceDetails(root: HTMLElement, basis?: ServicePolicyBasis): () => void;
