'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, X, FileText } from 'lucide-react';
import { toast } from '@/lib/toast';

interface ImageUploadProps {
  onChange?: (file: File | null) => void;
  value?: string | File | null;
  error?: string;
  label?: string;
  maxSizeMB?: number;
  acceptAnyFile?: boolean;
  multiple?: boolean;
  onChangeMultiple?: (files: File[]) => void;
  valuesMultiple?: File[];
}

export default function ImageUpload({
  onChange,
  value,
  error,
  label,
  maxSizeMB = 2,
  acceptAnyFile = false,
  multiple = false,
  onChangeMultiple,
  valuesMultiple = [],
}: ImageUploadProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileType, setFileType] = useState<string>('');

  // Sync value prop with local preview state
  useEffect(() => {
    if (multiple) {
      setPreview(null);
      setFileType('');
      return;
    }
    if (!value) {
      setPreview(null);
      setFileType('');
    } else if (typeof value === 'string') {
      setPreview(value);
      const isImg = value.match(/\.(jpeg|jpg|gif|png|svg|webp)/i) !== null || value.includes('image/upload');
      setFileType(isImg ? 'image' : 'file');
    } else if (value instanceof File) {
      const isImg = value.type.startsWith('image/');
      setFileType(isImg ? 'image' : 'file');
      const url = URL.createObjectURL(value);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [value, multiple]);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (multiple) {
        if (!onChangeMultiple) return;
        const validFiles: File[] = [];
        const sizeBytes = maxSizeMB * 1024 * 1024;
        for (const file of acceptedFiles) {
          if (file.size > sizeBytes) {
            toast.error(`Please choose a smaller file, maximum size allowed is ${maxSizeMB}MB.`);
          } else {
            validFiles.push(file);
          }
        }
        if (validFiles.length > 0) {
          onChangeMultiple([...valuesMultiple, ...validFiles]);
        }
        return;
      }

      const file = acceptedFiles[0];
      if (!file) return;

      // Fail-fast size validation
      const sizeBytes = maxSizeMB * 1024 * 1024;
      if (file.size > sizeBytes) {
        toast.error(`Please choose a smaller file, maximum size allowed is ${maxSizeMB}MB.`);
        return;
      }

      if (onChange) onChange(file);
    },
    [onChange, onChangeMultiple, valuesMultiple, maxSizeMB, multiple]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptAnyFile
      ? {
          'image/jpeg': ['.jpeg', '.jpg'],
          'image/png': ['.png'],
          'image/svg+xml': ['.svg'],
          'application/pdf': ['.pdf'],
          'application/msword': ['.doc'],
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
        }
      : {
          'image/jpeg': ['.jpeg', '.jpg'],
          'image/png': ['.png'],
          'image/svg+xml': ['.svg'],
        },
    maxFiles: multiple ? 10 : 1,
  });

  const removeFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onChange) onChange(null);
    setPreview(null);
    setFileType('');
  };

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-semibold text-slate-900 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div
        {...getRootProps()}
        className={`relative border-2 border-dashed rounded-2xl p-6 transition-all duration-300 text-center cursor-pointer flex flex-col items-center justify-center min-h-[160px] bg-slate-50/50 ${
          isDragActive
            ? 'border-blue-600 bg-blue-50'
            : error
            ? 'border-red-500 hover:border-red-400 bg-red-50/30'
            : 'border-slate-350 hover:border-slate-400 hover:bg-slate-100/50'
        }`}
      >
        <input {...getInputProps()} />

        {preview ? (
          fileType === 'image' ? (
            <div className="relative group w-32 h-32 rounded-xl overflow-hidden shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Preview"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button
                  type="button"
                  onClick={removeFile}
                  className="bg-red-600 hover:bg-red-500 text-white rounded-full p-1.5 transition-colors shadow-lg"
                  title="Remove photo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="relative group w-32 h-32 rounded-xl overflow-hidden shadow-md bg-white border border-slate-200 flex flex-col items-center justify-center p-3 text-slate-550">
              <FileText className="w-8 h-8 text-slate-400" />
              <span className="text-[9px] font-bold truncate mt-2 w-full text-center px-1">
                {value instanceof File ? value.name : 'Attached File'}
              </span>
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <button
                  type="button"
                  onClick={removeFile}
                  className="bg-red-600 hover:bg-red-500 text-white rounded-full p-1.5 transition-colors shadow-lg"
                  title="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="p-3 bg-slate-200/60 rounded-xl text-slate-500">
              <UploadCloud className="w-8 h-8" />
            </div>
            <div>
              <p className="text-slate-650 text-xs font-semibold">
                {multiple 
                  ? 'Drag & drop files or browse'
                  : acceptAnyFile 
                  ? 'Drag & drop your file or browse'
                  : 'Drag & drop your picture or browse'}
              </p>
              <p className="text-[10px] text-slate-450 mt-1 font-semibold">
                {multiple
                  ? `Supports PDF, DOCX, JPEG, PNG, SVG (Max ${maxSizeMB}MB)`
                  : acceptAnyFile
                  ? `Any file type is allowed (Maximum size: ${maxSizeMB}MB)`
                  : `Supports JPEG, PNG, SVG (Max ${maxSizeMB}MB)`}
              </p>
            </div>
          </div>
        )}
      </div>
      {error && <span className="text-xs text-red-500 mt-0.5">{error}</span>}
    </div>
  );
}
