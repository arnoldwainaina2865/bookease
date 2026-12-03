import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

function ToastNotifications() {
  return (
    <ToastContainer
      position="top-right"
      autoClose={4000}
      hideProgressBar={false}
      newestOnTop
      closeOnClick
      pauseOnFocusLoss
      pauseOnHover
      draggable
      limit={3}
      theme="light"
      style={{
        '--toastify-color-success': '#234E3D',
        '--toastify-color-progress-success': '#234E3D',
        '--toastify-font-family': 'inherit',
        '--toastify-toast-bd-radius': '12px',
      }}
    />
  )
}

export default ToastNotifications
