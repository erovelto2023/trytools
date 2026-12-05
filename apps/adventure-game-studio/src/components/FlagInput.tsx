import React from 'react';
import { useProject } from '../store';
import { TextInput } from './common';
import { collectFlags } from '../lib/projectHealth';

export function FlagInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { project } = useProject();
  const flags = collectFlags(project);
  return (
    <TextInput
      {...props}
      list="qf-flag-options"
      title={props.title ?? (flags.length ? `${flags.length} flags in this project` : 'Create a flag by typing a new name')}
    />
  );
}
