import React from "react";
import type { IconProps } from "@/src/components/icons";
import { getIconComponent } from "./icon-registry";

export interface RegistryIconProps extends IconProps {
  name?: string;
  fallback?: string;
}

/**
 * Renders a registered icon component via `React.createElement` so JSX callers
 * never invoke a dynamically looked-up component function directly during render.
 */
export function RegistryIcon({ name, fallback, ...props }: RegistryIconProps) {
  const Icon = getIconComponent(name, fallback);
  if (!Icon) return null;
  return React.createElement(Icon, props);
}
