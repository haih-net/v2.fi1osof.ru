import { styled } from '@linaria/react'

export const TextFieldStyled = styled.span`
  position: relative;
  display: block;
  width: 100%;

  input {
    box-sizing: border-box;
    width: 100%;
    min-height: 38px;
    padding: 8px 16px;
    font-size: 14px;
    font-family: inherit;
    border: 1px solid #e6e1d6;
    border-radius: 6px;
    background: #fff;
    color: inherit;

    &:hover:not(:disabled) {
      border-color: #a8a29e;
    }

    &:disabled {
      background: #f5f4f0;
    }

    &[data-masked] {
      -webkit-text-security: disc;
    }
  }

  &&& input {
    display: block;
    margin: 0;
  }

  &&[data-reveal] input {
    padding-right: 52px;
  }

  && > button {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: 44px;
    min-height: 0;
    padding: 0;
    border-radius: 0 5px 5px 0;

    [data-icon='action'] {
      display: none;
    }

    &:focus-visible:not(:disabled) {
      [data-icon='state'] {
        display: none;
      }
      [data-icon='action'] {
        display: block;
      }
    }

    @media (hover: hover) {
      &:hover:not(:disabled) {
        [data-icon='state'] {
          display: none;
        }
        [data-icon='action'] {
          display: block;
        }
      }
    }
  }
`
