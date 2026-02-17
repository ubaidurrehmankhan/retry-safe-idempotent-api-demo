import { ReactNode } from 'react';

/**
 * Card component props.
 */
interface CardProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Card container component.
 */
export const Card = ({ children, className = '' }: CardProps): JSX.Element => {
  return (
    <div
      className={`bg-white rounded-lg shadow-md overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
};

/**
 * CardHeader component props.
 */
interface CardHeaderProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Card header section.
 */
export const CardHeader = ({
  children,
  className = '',
}: CardHeaderProps): JSX.Element => {
  return (
    <div className={`px-6 py-4 border-b border-gray-200 ${className}`}>
      {children}
    </div>
  );
};

/**
 * CardTitle component props.
 */
interface CardTitleProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Card title element.
 */
export const CardTitle = ({
  children,
  className = '',
}: CardTitleProps): JSX.Element => {
  return (
    <h2 className={`text-lg font-semibold text-gray-900 ${className}`}>
      {children}
    </h2>
  );
};

/**
 * CardContent component props.
 */
interface CardContentProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Card content section.
 */
export const CardContent = ({
  children,
  className = '',
}: CardContentProps): JSX.Element => {
  return <div className={`px-6 py-4 ${className}`}>{children}</div>;
};

/**
 * CardFooter component props.
 */
interface CardFooterProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/**
 * Card footer section.
 */
export const CardFooter = ({
  children,
  className = '',
}: CardFooterProps): JSX.Element => {
  return (
    <div
      className={`px-6 py-4 bg-gray-50 border-t border-gray-200 ${className}`}
    >
      {children}
    </div>
  );
};
