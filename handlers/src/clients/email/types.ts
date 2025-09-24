
export interface fromProps {
  name: string;
  email: string;
}
export interface SendEmailParams {
  to: string[];
  from: fromProps;
  subject: string;
  text?: string;
  html: string;
}
